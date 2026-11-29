using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Threading;
using System.Web.Script.Serialization;

namespace ScreenTrailWindows {
    public sealed class WindowContext {
        public string app;
        public string title;
        public int pid;
        public long windowId;
        public string bundleId;
    }
    public sealed class Packet {
        public string type;
        public long at;
        public WindowContext context;
        public int width;
        public int height;
        public string imageId;
        public string jpeg;
        public string rgba;
        public string reason;
        public double durationMs;
    }
    public static class Capture {
        private static string lastSignature;
        private static readonly object rulesLock = new object();
        private static HashSet<string> excludedApps = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private static Exception inputFailure;
        public sealed class RuleUpdate { public string type { get; set; } public string[] apps { get; set; } }
        private delegate bool EnumWindowProc(IntPtr window, IntPtr parameter);
        [DllImport("user32.dll", SetLastError = true)] private static extern bool EnumWindows(EnumWindowProc callback, IntPtr parameter);
        [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr window);
        [DllImport("user32.dll", SetLastError = true)] private static extern IntPtr OpenInputDesktop(uint flags, bool inherit, uint access);
        [DllImport("user32.dll", SetLastError = true)] private static extern bool CloseDesktop(IntPtr desktop);
        [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool GetUserObjectInformation(IntPtr obj, int index, StringBuilder value, int length, out int needed);
        [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr window, StringBuilder text, int max);
        [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
        [DllImport("user32.dll", SetLastError = true)] private static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
        [DllImport("kernel32.dll", SetLastError = true)] private static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] private static extern bool QueryFullProcessImageName(IntPtr process, uint flags, StringBuilder path, ref int size);
        [DllImport("kernel32.dll", SetLastError = true)] private static extern bool CloseHandle(IntPtr handle);

        public static long Now() { return DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(); }
        public static void Reset() { lastSignature = null; }
        public static void Initialize() {
            // PowerShell 宿主可能已设置进程模式；明确设置采样线程，不忽略 DPI 初始化失败。
            if (SetThreadDpiAwarenessContext(new IntPtr(-4)) == IntPtr.Zero)
                throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot configure capture thread DPI awareness");
        }
        public static void Configure(string json) {
            string[] apps = new JavaScriptSerializer().Deserialize<string[]>(json);
            if (apps == null) throw new ArgumentException("Application exclusions must be an array");
            foreach (string app in apps) if (String.IsNullOrWhiteSpace(app)) throw new ArgumentException("Empty application identity");
            lock (rulesLock) { excludedApps = new HashSet<string>(apps, StringComparer.OrdinalIgnoreCase); }
        }
        public static void WatchInput() {
            // 后台线程只接收配置；异常交给采样主循环报告，不在后台吞掉错误。
            Thread reader = new Thread(delegate() {
                try {
                    string line;
                    while ((line = Console.ReadLine()) != null) {
                        ApplyUpdate(line);
                    }
                    throw new EndOfStreamException("Application exclusion input closed");
                } catch (Exception error) { lock (rulesLock) { inputFailure = error; } }
            });
            reader.IsBackground = true; reader.Start();
        }
        public static void ApplyUpdate(string line) {
            RuleUpdate update = new JavaScriptSerializer().Deserialize<RuleUpdate>(line);
            if (update == null || update.type != "set-excluded-apps" || update.apps == null)
                throw new ArgumentException("Invalid application exclusion update");
            Configure(new JavaScriptSerializer().Serialize(update.apps));
        }
        public static object ListApplications() {
            Dictionary<string, string> apps = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            Exception failure = null;
            EnumWindowProc callback = delegate(IntPtr window, IntPtr parameter) {
                if (!IsWindowVisible(window)) return true;
                try {
                    WindowContext context = ReadWindow(window);
                    if (context != null && !String.IsNullOrEmpty(context.title)) apps[context.bundleId] = context.app;
                } catch (Exception error) { failure = error; return false; }
                return true;
            };
            bool complete = EnumWindows(callback, IntPtr.Zero);
            if (failure != null) throw failure;
            if (!complete) throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot enumerate application windows");
            List<object> result = new List<object>();
            foreach (KeyValuePair<string, string> app in apps) result.Add(new { bundleId = app.Key, name = app.Value });
            return new { applications = result };
        }
        public static bool DesktopAvailable() {
            if (!Environment.UserInteractive) return false;
            IntPtr desktop = OpenInputDesktop(0, false, 0x101);
            if (desktop == IntPtr.Zero) {
                int error = Marshal.GetLastWin32Error();
                if (error == 5) return false;
                throw new Win32Exception(error, "Cannot open the input desktop");
            }
            try {
                StringBuilder name = new StringBuilder(256);
                int needed;
                if (!GetUserObjectInformation(desktop, 2, name, name.Capacity * 2, out needed))
                    throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot inspect the input desktop");
                // 不采集 Winlogon/UAC 等安全桌面，解锁后由宿主重建采集进程。
                return String.Equals(name.ToString(), "Default", StringComparison.OrdinalIgnoreCase);
            } finally {
                if (!CloseDesktop(desktop)) throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot release the input desktop");
            }
        }
        private static WindowContext Foreground() {
            IntPtr window = GetForegroundWindow();
            if (window == IntPtr.Zero) return null;
            return ReadWindow(window);
        }
        private static WindowContext ReadWindow(IntPtr window) {
            uint pid;
            GetWindowThreadProcessId(window, out pid);
            StringBuilder title = new StringBuilder(4096);
            GetWindowText(window, title, title.Capacity);
            if (pid == 0) return null;
            // 只申请有限查询权限，避免 MainModule 的跨位数及不必要的内存读取权限要求。
            IntPtr process = OpenProcess(0x1000, false, pid);
            if (process == IntPtr.Zero) {
                int error = Marshal.GetLastWin32Error();
                if (error == 87 || error == 1168) {
                    Console.Error.WriteLine("Application exited while reading window context: pid=" + pid);
                    return null;
                }
                throw new Win32Exception(error, "Cannot identify foreground application pid=" + pid);
            }
            try {
                StringBuilder executable = new StringBuilder(32768); int size = executable.Capacity;
                if (!QueryFullProcessImageName(process, 0, executable, ref size))
                    throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot read application executable pid=" + pid);
                string file = executable.ToString();
                return new WindowContext { app = Path.GetFileNameWithoutExtension(file), title = title.ToString(), pid = (int)pid,
                    windowId = window.ToInt64(), bundleId = "win32:" + Path.GetFullPath(file).ToLowerInvariant() };
            } finally {
                if (!CloseHandle(process)) throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot release application query handle");
            }
        }
        private static string ExclusionReason(WindowContext context) {
            if (context.title.Contains("[dsh-screen-trail]")) return "self-surface";
            return context.bundleId != null && excludedApps.Contains(context.bundleId) ? "app-list" : null;
        }
        private static Packet Skip(string reason) { Reset(); return new Packet { type = "diagnostic", at = Now(), reason = reason }; }
        private static string Hash(byte[] bytes) {
            using (SHA256 hash = SHA256.Create()) return BitConverter.ToString(hash.ComputeHash(bytes)).Replace("-", "").ToLowerInvariant();
        }
        private static Packet Encode(Bitmap bitmap, WindowContext context, int dimension, bool deduplicate) {
            double thumbScale = Math.Min(64.0 / bitmap.Width, 64.0 / bitmap.Height);
            int width = Math.Max(1, (int)Math.Round(bitmap.Width * thumbScale));
            int height = Math.Max(1, (int)Math.Round(bitmap.Height * thumbScale));
            byte[] rgba = new byte[width * height * 4];
            using (Bitmap thumbnail = new Bitmap(width, height, PixelFormat.Format24bppRgb)) {
                using (Graphics graphics = Graphics.FromImage(thumbnail)) graphics.DrawImage(bitmap, 0, 0, width, height);
                for (int y = 0; y < height; y++) for (int x = 0; x < width; x++) {
                    Color pixel = thumbnail.GetPixel(x, y);
                    int offset = (y * width + x) * 4;
                    rgba[offset] = pixel.R; rgba[offset + 1] = pixel.G; rgba[offset + 2] = pixel.B; rgba[offset + 3] = 255;
                }
            }
            string signature = Hash(rgba) + ":" + context.pid + ":" + context.windowId + ":" + context.title;
            if (deduplicate && signature == lastSignature) return new Packet { type = "idle", at = Now(), context = context };
            double scale = Math.Min(1.0, Math.Min((double)dimension / bitmap.Width, (double)dimension / bitmap.Height));
            using (Bitmap image = new Bitmap(Math.Max(1, (int)Math.Round(bitmap.Width * scale)), Math.Max(1, (int)Math.Round(bitmap.Height * scale)), PixelFormat.Format24bppRgb)) {
                using (Graphics graphics = Graphics.FromImage(image)) {
                    graphics.InterpolationMode = InterpolationMode.HighQualityBilinear;
                    graphics.DrawImage(bitmap, 0, 0, image.Width, image.Height);
                }
                using (MemoryStream output = new MemoryStream()) {
                    image.Save(output, ImageFormat.Jpeg);
                    byte[] jpeg = output.ToArray();
                    lastSignature = signature;
                    return new Packet { type = "frame", at = Now(), context = context, width = width, height = height,
                        imageId = Hash(jpeg), jpeg = Convert.ToBase64String(jpeg), rgba = Convert.ToBase64String(rgba) };
                }
            }
        }
        public static Packet Sample(int dimension) {
            Stopwatch timer = Stopwatch.StartNew();
            lock (rulesLock) {
                if (inputFailure != null) throw new InvalidOperationException("Application exclusion input failed", inputFailure);
            }
            WindowContext context = Foreground();
            if (context == null) return Skip("foreground-unavailable");
            lock (rulesLock) {
                if (inputFailure != null) throw new InvalidOperationException("Application exclusion input failed", inputFailure);
                string reason = ExclusionReason(context);
                if (reason != null) { Reset(); return new Packet { type = "excluded", at = Now(), context = context, reason = reason }; }
            }
            Screen primary = Screen.PrimaryScreen;
            if (primary == null) throw new InvalidOperationException("The primary display is unavailable");
            Rectangle bounds = primary.Bounds;
            if (bounds.Width <= 0 || bounds.Height <= 0) throw new InvalidOperationException("The primary display has invalid dimensions");
            // GDI 不保证 alpha 通道有效，使用不透明 RGB，避免缩放时合成为黑色或透明画面。
            using (Bitmap bitmap = new Bitmap(bounds.Width, bounds.Height, PixelFormat.Format24bppRgb)) {
                using (Graphics graphics = Graphics.FromImage(bitmap)) graphics.CopyFromScreen(bounds.Location, Point.Empty, bounds.Size, CopyPixelOperation.SourceCopy);
                // 截图期间窗口或排除配置可能改变；不输出身份与画面不一致的帧。
                WindowContext after = Foreground();
                if (after == null || after.windowId != context.windowId || after.pid != context.pid || after.title != context.title)
                    return Skip("foreground-changed-during-capture");
                lock (rulesLock) {
                    if (inputFailure != null) throw new InvalidOperationException("Application exclusion input failed", inputFailure);
                    string reason = ExclusionReason(after);
                    if (reason != null) { Reset(); return new Packet { type = "excluded", at = Now(), context = after, reason = reason }; }
                    Packet packet = Encode(bitmap, context, dimension, true);
                    packet.durationMs = timer.Elapsed.TotalMilliseconds;
                    return packet;
                }
            }
        }
        public static Packet SelfTest() {
            Configure("[\"win32:c:\\\\private.exe\"]");
            lock (rulesLock) {
                if (ExclusionReason(new WindowContext { title = "Mail", bundleId = "WIN32:C:\\PRIVATE.EXE" }) != "app-list")
                    throw new InvalidOperationException("Application exclusion self-test failed");
                if (ExclusionReason(new WindowContext { title = "Harness [dsh-screen-trail]" }) != "self-surface")
                    throw new InvalidOperationException("Self exclusion self-test failed");
            }
            ApplyUpdate("{\"type\":\"set-excluded-apps\",\"apps\":[]}");
            lock (rulesLock) { if (excludedApps.Count != 0) throw new InvalidOperationException("Application exclusion update self-test failed"); }
            bool invalidRejected = false;
            try { ApplyUpdate("{\"type\":\"invalid\",\"apps\":[]}"); }
            catch (ArgumentException) { invalidRejected = true; }
            if (!invalidRejected) throw new InvalidOperationException("Invalid exclusion update was accepted");
            // 自测仅编码内存图像，不读取真实屏幕、前台窗口或输入桌面。
            using (Bitmap bitmap = new Bitmap(80, 50)) {
                using (Graphics graphics = Graphics.FromImage(bitmap)) { graphics.Clear(Color.White); graphics.FillRectangle(Brushes.Red, 10, 10, 30, 20); }
                return Encode(bitmap, new WindowContext { app = "SelfTest", title = "Synthetic frame", pid = 0, windowId = 1 }, 1600, false);
            }
        }
    }
}
