$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
$loader=Get-ChildItem target/release/build/webview2-com-sys*/**/out/x64/WebView2Loader.dll|Select-Object -First 1
if($loader -and (!(Test-Path target/release/WebView2Loader.dll) -or (Get-FileHash $loader.FullName).Hash -ne (Get-FileHash target/release/WebView2Loader.dll).Hash)){Copy-Item $loader.FullName target/release/WebView2Loader.dll -Force}
$compiler=Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $compiler /nologo /target:winexe /reference:Microsoft.VisualBasic.dll /platform:x64 /win32icon:vanta.ico /resource:vanta.ico,vanta.ico /resource:THIRD-PARTY-NOTICES.txt,THIRD-PARTY-NOTICES.txt /resource:PRIVACY.md,PRIVACY.md /out:Vanta-Setup-x64.exe /resource:target/release/vanta.exe,vanta.exe /resource:target/release/WebView2Loader.dll,WebView2Loader.dll Setup.cs
if($LASTEXITCODE){throw 'Setup build failed'}
Compress-Archive -Path target/release/vanta.exe,target/release/WebView2Loader.dll,PRIVACY.md,THIRD-PARTY-NOTICES.txt -DestinationPath Vanta-Windows-x64.zip -Force
