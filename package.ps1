$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
$loader=Get-ChildItem target/release/build/webview2-com-sys*/**/out/x64/WebView2Loader.dll|Select-Object -First 1
if($loader){Copy-Item $loader.FullName target/release/WebView2Loader.dll -Force}
$compiler=Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $compiler /nologo /target:winexe /reference:Microsoft.VisualBasic.dll /platform:x64 /win32icon:vanta.ico /resource:vanta.ico,vanta.ico /out:Vanta-Eclipse-1.0.0-rc.2-Setup-x64.exe /resource:target/release/vanta.exe,vanta.exe /resource:target/release/WebView2Loader.dll,WebView2Loader.dll Setup.cs
if($LASTEXITCODE){throw 'Setup build failed'}
Compress-Archive -Path target/release/vanta.exe,target/release/WebView2Loader.dll,RC.md -DestinationPath Vanta-Eclipse-1.0.0-rc.2-Windows-x64.zip -Force
