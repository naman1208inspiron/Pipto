param([switch] $Bundle)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$jdk = Get-ChildItem .tools -Directory -Filter 'jdk-21*' -ErrorAction SilentlyContinue | Select-Object -First 1
if ($jdk) { $env:JAVA_HOME = $jdk.FullName }
if (!$env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $env:USERPROFILE 'AppData/Local/Android/sdk' }
$gradle = Join-Path $PSScriptRoot '.tools/gradle-8.14.3/bin/gradle.bat'
if (!(Test-Path $gradle)) { $gradle = Join-Path $PSScriptRoot 'android/gradlew.bat' }
npm.cmd run sync
if ($LASTEXITCODE) { throw 'Capacitor sync failed' }
$tasks = @(':app:assembleDebug')
if ($Bundle) { $tasks += ':app:bundleRelease' }
Push-Location android
try {
    & $gradle @tasks --max-workers=1 --no-daemon '-Dorg.gradle.jvmargs=-Xmx640m -Xms64m -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -XX:ActiveProcessorCount=1 -XX:ReservedCodeCacheSize=64m -Xss1m' '-Pkotlin.compiler.execution.strategy=in-process'
    if ($LASTEXITCODE) { throw 'Gradle failed' }
} finally { Pop-Location }
& ./verify.ps1
if ($Bundle) { Copy-Item android/app/build/outputs/bundle/release/app-release.aab Pipto-unsigned.aab }
