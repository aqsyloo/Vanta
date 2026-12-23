$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $target = "Vanta-Eclipse-1.0.0-alpha.1-Windows-x64.zip"
    $dll = Get-ChildItem target/release/build/webview2-com-sys*/**/out/x64/WebView2Loader.dll | Select-Object -First 1
    if ($dll) { Copy-Item -LiteralPath $dll.FullName -Destination target/release/WebView2Loader.dll -Force }
    $files = @('target/release/vanta.exe','target/release/WebView2Loader.dll','ALPHA.md')
    foreach ($file in $files) { if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing $file" } }
    Compress-Archive -LiteralPath $files -DestinationPath $target -Force
    $archive = [IO.Compression.ZipFile]::OpenRead((Join-Path $PWD $target))
    try {
        foreach ($file in $files) {
            $entry = $archive.GetEntry([IO.Path]::GetFileName($file))
            $stream = $entry.Open()
            try {
                if ((Get-FileHash -InputStream $stream).Hash -ne (Get-FileHash -LiteralPath $file).Hash) { throw "Mismatch in $file" }
            } finally { $stream.Dispose() }
        }
    } finally { $archive.Dispose() }
    Get-FileHash -LiteralPath $target
} finally { Pop-Location }
