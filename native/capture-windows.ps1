param(
    [ValidateRange(480, 4096)][int]$Dimension = 1600,
    [long]$SampleIntervalSec = 5,
    [switch]$Once,
    [switch]$SelfTest
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
function Send-Packet($value) {
    [Console]::Out.WriteLine((ConvertTo-Json -InputObject $value -Depth 8 -Compress))
    [Console]::Out.Flush()
}
try {
    if ($SampleIntervalSec -lt 1 -or $SampleIntervalSec -gt 9007199254740991) { throw 'SampleIntervalSec must be a positive safe integer' }
    $source = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'capture-windows.cs'), [Text.Encoding]::UTF8)
    Add-Type -TypeDefinition $source -ReferencedAssemblies 'System.dll', 'System.Core.dll', 'System.Drawing.dll', 'System.Windows.Forms.dll'
    if ($SelfTest) {
        Send-Packet @{ type = 'self-test'; ok = $true; platform = 'win32'; frame = [ScreenTrailWindows.Capture]::SelfTest() }
        exit 0
    }
    [ScreenTrailWindows.Capture]::Initialize()
    $clock = [Diagnostics.Stopwatch]::StartNew()
    $lastTick = $clock.Elapsed.TotalSeconds
    $waiting = $false
    $ready = $false
    while ($true) {
        $now = $clock.Elapsed.TotalSeconds
        $gap = $now - $lastTick -gt [Math]::Max(15.0, 2.0 * $SampleIntervalSec + 2.0)
        $available = [ScreenTrailWindows.Capture]::DesktopAvailable()
        if (-not $available -or $gap) {
            if ($Once) { throw 'The interactive Windows desktop is unavailable or locked' }
            if (-not $waiting) {
                $reason = 'desktop-unavailable'
                if ($gap) { $reason = 'resume-gap' }
                Send-Packet @{ type = 'waiting'; at = [ScreenTrailWindows.Capture]::Now(); reason = $reason }
                [ScreenTrailWindows.Capture]::Reset()
            }
            $waiting = $true
        } elseif ($waiting) {
            Send-Packet @{ type = 'wake'; at = [ScreenTrailWindows.Capture]::Now(); reason = 'desktop-available' }
            # The controller replaces this process; never emit frames from an old waiting stream.
            while ($true) { Start-Sleep -Seconds 1 }
        } else {
            if (-not $ready) {
                Send-Packet @{ type = 'ready'; platform = 'win32'; sampleIntervalSec = $SampleIntervalSec; displayId = 'primary' }
                $ready = $true
            }
            Send-Packet ([ScreenTrailWindows.Capture]::Sample($Dimension))
            if ($Once) { exit 0 }
        }
        $lastTick = $now
        $next = $now + $SampleIntervalSec
        if ($waiting) { $next = $now + [Math]::Min(2.0, $SampleIntervalSec) }
        while ($clock.Elapsed.TotalSeconds -lt $next) {
            Start-Sleep -Milliseconds ([int][Math]::Min(1000.0, [Math]::Max(1.0, ($next - $clock.Elapsed.TotalSeconds) * 1000.0)))
        }
    }
} catch {
    $failure = $_.Exception
    while ($null -ne $failure.InnerException) { $failure = $failure.InnerException }
    $code = 'WINDOWS_CAPTURE_FAILED'
    if ($failure -is [ComponentModel.Win32Exception]) { $code = $failure.NativeErrorCode }
    Send-Packet @{ type = 'error'; message = $failure.Message; domain = 'WindowsCapture'; code = $code }
    [Console]::Error.WriteLine($failure.ToString())
    exit 1
}
