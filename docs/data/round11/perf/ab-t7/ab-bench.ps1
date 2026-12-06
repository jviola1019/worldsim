$S = 'C:\Users\jviol\AppData\Local\Temp\claude\1a355c93242dd724\160e87cf-1706-4801-bec2-47571465e7ca\scratchpad'
$bench = "$S\wt-found\benchmarks\tier-bench.mjs"
$out = "$S\ab-results"
New-Item -ItemType Directory -Force $out | Out-Null
$env:URL = 'http://localhost:4196/'
foreach ($round in 1, 2) {
  foreach ($ver in 'base', 'head') {
    $dir = if ($ver -eq 'base') { "$S\ab-base" } else { "$S\wt-found" }
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'npx vite preview --port 4196 --strictPort' -WorkingDirectory $dir -PassThru -WindowStyle Hidden
    $ok = $false
    for ($i = 0; $i -lt 60; $i++) { try { Invoke-WebRequest -UseBasicParsing 'http://localhost:4196/' -TimeoutSec 2 | Out-Null; $ok = $true; break } catch { Start-Sleep -Milliseconds 500 } }
    if (-not $ok) { "server for $ver did not start" | Out-File -Append "$out\log.txt"; taskkill /PID $p.Id /T /F | Out-Null; continue }
    foreach ($mode in 'gpu', 'sw') {
      $args2 = @($bench, 'desktop'); if ($mode -eq 'gpu') { $args2 += '--gpu' }
      Set-Location "$S\wt-found"
      & node @args2 > "$out\r$round-$ver-$mode.txt" 2> "$out\r$round-$ver-$mode.err"
      "r$round $ver $mode exit $LASTEXITCODE" | Out-File -Append "$out\log.txt"
    }
    taskkill /PID $p.Id /T /F | Out-Null
    Start-Sleep -Seconds 2
  }
}
'done' | Out-File -Append "$out\log.txt"
