# Tạo khoá ký cho bản APK chính thức. Chạy MỘT lần duy nhất.
# keytool sẽ hỏi mật khẩu; script này không nhận và không lưu mật khẩu.
param(
  [string]$Keystore = "$env:USERPROFILE\dmoney-keys\dmoney-release.jks"
)
$ErrorActionPreference = 'Stop'

if (Test-Path $Keystore) {
  throw "Đã có khoá tại $Keystore. Không tạo đè: mất khoá cũ là không cập nhật được app đã cài."
}
$jdk = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { "$env:ProgramFiles\Android\Android Studio\jbr" }
$keytool = Join-Path $jdk 'bin\keytool.exe'
if (-not (Test-Path $keytool)) { throw "Không thấy keytool tại $keytool. Đặt JAVA_HOME trỏ tới JDK của Android Studio." }

New-Item -ItemType Directory -Force (Split-Path $Keystore) | Out-Null
Write-Host "Nhập mật khẩu cho khoá (ít nhất 6 ký tự). Hãy lưu vào trình quản lý mật khẩu."
& $keytool -genkeypair -keystore $Keystore -alias dmoney -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=DMoney"
if ($LASTEXITCODE -ne 0) { throw "keytool không tạo được khoá." }

Write-Host ""
Write-Host "Đã tạo: $Keystore"
Write-Host "Sao lưu file này và mật khẩu ở nơi khác ngoài máy. Mất một trong hai thì không cập nhật được app."
