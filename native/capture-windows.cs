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

namespace ScreenTrailWindows {
    public sealed class WindowContext {
        public string app;
        public string title;
        public int pid;
        public long windowId;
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
    }
    public static class Capture {
        private static string lastSignature;
        [DllImport("user32.dll", SetLastError = true)] private static extern IntPtr OpenInputDesktop(uint flags, bool inherit, uint access);
        [DllImport("user32.dll", SetLastError = true)] private static extern bool CloseDesktop(IntPtr desktop);
        [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool GetUserObjectInformation(IntPtr obj, int index, StringBuilder value, int length, out int needed);
        [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr window, StringBuilder text, int max);
        [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
        [DllImport("user32.dll", SetLastError = true)] private static extern bool SetProcessDpiAwarenessContext(IntPtr context);

        public static long Now() { return DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(); }
        public static void Reset() { lastSignature = null; }
        public static void Initialize() {
            // 使用物理像素，防止缩放比例导致主屏裁剪或坐标偏移；已设置 DPI 感知时无需重复设置。
            if (!SetProcessDpiAwarenessContext(new IntPtr(-4))) {
                int error = Marshal.GetLastWin32Error();
                if (error != 5) throw new Win32Exception(error, "Cannot configure capture DPI awareness");
            }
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
            if (window == IntPtr.Zero) return new WindowContext { app = "Desktop", title = "Desktop", pid = 0, windowId = 0 };
            uint pid;
            GetWindowThreadProcessId(window, out pid);
            StringBuilder title = new StringBuilder(4096);
            GetWindowText(window, title, title.Capacity);
            using (Process process = Process.GetProcessById((int)pid)) {
                return new WindowContext { app = process.ProcessName, title = title.ToString(), pid = (int)pid, windowId = window.ToInt64() };
            }
        }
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
            WindowContext context = Foreground();
            if (context.title.Contains("[dsh-screen-trail]")) { Reset(); return new Packet { type = "excluded", at = Now(), context = context }; }
            Screen primary = Screen.PrimaryScreen;
            if (primary == null) throw new InvalidOperationException("The primary display is unavailable");
            Rectangle bounds = primary.Bounds;
            if (bounds.Width <= 0 || bounds.Height <= 0) throw new InvalidOperationException("The primary display has invalid dimensions");
            // GDI 不保证 alpha 通道有效，使用不透明 RGB，避免缩放时合成为黑色或透明画面。
            using (Bitmap bitmap = new Bitmap(bounds.Width, bounds.Height, PixelFormat.Format24bppRgb)) {
                using (Graphics graphics = Graphics.FromImage(bitmap)) graphics.CopyFromScreen(bounds.Location, Point.Empty, bounds.Size, CopyPixelOperation.SourceCopy);
                return Encode(bitmap, context, dimension, true);
            }
        }
        public static Packet SelfTest() {
            // 自测仅编码内存图像，不读取真实屏幕、前台窗口或输入桌面。
            using (Bitmap bitmap = new Bitmap(80, 50)) {
                using (Graphics graphics = Graphics.FromImage(bitmap)) { graphics.Clear(Color.White); graphics.FillRectangle(Brushes.Red, 10, 10, 30, 20); }
                return Encode(bitmap, new WindowContext { app = "SelfTest", title = "Synthetic frame", pid = 0, windowId = 1 }, 1600, false);
            }
        }
    }
}
