$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
Add-Type -AssemblyName System.IO.Compression.FileSystem
$apk = (Resolve-Path 'android/app/build/outputs/apk/debug/app-debug.apk').Path
$archive = [System.IO.Compression.ZipFile]::OpenRead($apk)
try {
    foreach ($name in 'index.html','style.css','app.js','icon.png') {
        $entry = $archive.GetEntry("assets/public/$name")
        if (!$entry) { throw "Missing $name" }
        $stream = $entry.Open()
        try {
            $actual = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash
            if ($actual -ne (Get-FileHash "www/$name").Hash) { throw "Stale $name" }
        } finally { $stream.Dispose() }
    }
} finally { $archive.Dispose() }
$tools = Join-Path $env:ANDROID_HOME 'build-tools/35.0.0'
& "$tools/apksigner.bat" verify --print-certs $apk
if ($LASTEXITCODE) { throw 'APK signature verification failed' }
& "$tools/aapt.exe" dump badging $apk | Select-String -Pattern "^package:|^sdkVersion:|^targetSdkVersion:|^application-label:|^launchable-activity:"
if ($LASTEXITCODE) { throw 'APK metadata verification failed' }
Copy-Item -LiteralPath $apk -Destination 'Pipto-debug.apk'
Get-FileHash 'Pipto-debug.apk'
