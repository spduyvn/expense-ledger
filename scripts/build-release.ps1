# Build APK và AAB bản chính thức, ký bằng khoá của bạn.
# Mật khẩu được hỏi khi chạy, chỉ nằm trong biến môi trường của lần build này.
param(
  [string]$Keystore = "$env:USERPROFILE\dmoney-keys\dmoney-release.jks"
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent

if (-not (Test-Path $Keystore)) { throw "Chưa có khoá tại $Keystore. Chạy scripts\create-keystore.ps1 trước." }

# Capacitor cần Node 24: dùng bản nvm đã cài cho riêng lần chạy này, không đổi Node mặc định.
$node24 = Get-ChildItem "$env:LOCALAPPDATA\Author Software\nvm\installs" -Directory -Filter 'v24*' -ErrorAction SilentlyContinue | Select-Object -Last 1
if ($node24) { $env:PATH = "$($node24.FullName);$env:PATH" }
if ([int](((node -v) -replace '^v', '') -split '\.')[0] -lt 24) { throw "Cần Node 24 trở lên." }

$secure = Read-Host -AsSecureString "Mật khẩu khoá ký"
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
$saved = @{ VITE_APP_ENV = $env:VITE_APP_ENV; JAVA_TOOL_OPTIONS = $env:JAVA_TOOL_OPTIONS; JAVA_HOME = $env:JAVA_HOME }
try {
  # Plugin Capacitor đòi đúng JDK 21 (không nhận bản mới hơn): ưu tiên Temurin 21, sau đó mới tới JDK của Android Studio.
  $jdk21 = Get-ChildItem "$env:ProgramFiles\Eclipse Adoptium" -Directory -Filter 'jdk-21*' -ErrorAction SilentlyContinue | Select-Object -Last 1
  $jbr = "$env:ProgramFiles\Android\Android Studio\jbr"
  if ($jdk21) { $env:JAVA_HOME = $jdk21.FullName } elseif (Test-Path $jbr) { $env:JAVA_HOME = $jbr }
  $env:DMONEY_KEYSTORE = (Resolve-Path $Keystore).Path
  $env:DMONEY_KEYSTORE_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  $env:VITE_APP_ENV = 'production'
  # Tránh lỗi "Unable to establish loopback connection" của Gradle khi đường dẫn thư mục tạm quá dài.
  New-Item -ItemType Directory -Force "$env:PUBLIC\dm-tmp" | Out-Null
  $env:JAVA_TOOL_OPTIONS = "-Djdk.net.unixdomain.tmpdir=$($env:PUBLIC -replace '\\', '/')/dm-tmp"

  Push-Location $root
  try {
    npm run build:android
    if ($LASTEXITCODE -ne 0) { throw "Build giao diện thất bại." }
    Push-Location android
    try {
      .\gradlew.bat --no-daemon assembleRelease bundleRelease
      if ($LASTEXITCODE -ne 0) { throw "Build Android thất bại (kiểm tra lại mật khẩu)." }
    } finally { Pop-Location }

    $version = (Get-Content package.json -Raw | ConvertFrom-Json).version
    New-Item -ItemType Directory -Force release | Out-Null
    Copy-Item android\app\build\outputs\apk\release\app-release.apk "release\dmoney-$version.apk" -Force
    Copy-Item android\app\build\outputs\bundle\release\app-release.aab "release\dmoney-$version.aab" -Force
    Write-Host ""
    Write-Host "APK cài trực tiếp: $root\release\dmoney-$version.apk"
    Write-Host "AAB cho Google Play: $root\release\dmoney-$version.aab"
  } finally { Pop-Location }
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  Remove-Item Env:DMONEY_KEYSTORE, Env:DMONEY_KEYSTORE_PASSWORD -ErrorAction SilentlyContinue
  $env:VITE_APP_ENV = $saved.VITE_APP_ENV
  $env:JAVA_TOOL_OPTIONS = $saved.JAVA_TOOL_OPTIONS
  $env:JAVA_HOME = $saved.JAVA_HOME
}
