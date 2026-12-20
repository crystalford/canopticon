// The home downloader's two PowerShell scripts (2026-12-11, homefetch.ts),
// served by the site: the installer (with the token written in, so it is
// served only with the token) and the agent it keeps running. Windows
// PowerShell 5.1, no administrator rights: the agent starts at sign-in from
// the Startup folder, hidden, one copy at a time (a named mutex), and fetches
// yt-dlp and ffmpeg into its own folder the first time.

import { AGENT_VERSION, PART_BYTES, YT_MAX_MIN } from "./homefetch";

export const SITE = "https://canopticon.com";

/** The agent: ask for work every minute, download, upload in equal parts. */
export const AGENT_PS1 = `# Canopticon home downloader, version ${AGENT_VERSION}.
# Asks canopticon.com for a video to fetch, downloads it with yt-dlp on this
# computer's connection, and uploads it back in parts. Installed by
# install.ps1 into %LOCALAPPDATA%\\CanopticonFetcher; started at sign-in.
param([string]$Dir = (Join-Path $env:LOCALAPPDATA 'CanopticonFetcher'))
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Version = '${AGENT_VERSION}'
$Site = '${SITE}'
$PartBytes = ${PART_BYTES}
$YtMaxMs = ${YT_MAX_MIN} * 60000
$Bin = Join-Path $Dir 'bin'
$Tmp = Join-Path $Dir 'tmp'
$Log = Join-Path $Dir 'fetcher.log'
New-Item -ItemType Directory -Force -Path $Bin, $Tmp | Out-Null
# The tools it fetches (Deno among them) are found on the PATH.
$env:PATH = "$Bin;$env:PATH"
$Token = (Get-Content -Raw (Join-Path $Dir 'token.txt')).Trim()
$Headers = @{ Authorization = "Bearer $Token" }

$created = $false
$mutex = New-Object System.Threading.Mutex($true, 'Global\\CanopticonFetcher', [ref]$created)
if (-not $created) { exit 0 }

function Log([string]$m) {
  Add-Content -Path $Log -Value ("{0} {1}" -f (Get-Date -Format s), $m)
  if ((Get-Item $Log).Length -gt 2MB) { Move-Item -Force $Log "$Log.old" }
}

function Ensure-Tools {
  # yt-dlp needs a JavaScript runtime to read YouTube (2026-12-11: every
  # download failed with "No supported JavaScript runtime could be found");
  # it finds Deno on the PATH.
  $deno = Join-Path $Bin 'deno.exe'
  if (-not (Test-Path $deno)) {
    Log 'Fetching deno'
    $dz = Join-Path $Tmp 'deno.zip'
    Invoke-WebRequest -TimeoutSec 900 -UseBasicParsing 'https://github.com/denoland/deno/releases/latest/download/deno-x86_64-pc-windows-msvc.zip' -OutFile $dz
    Expand-Archive -Path $dz -DestinationPath $Bin -Force
    Remove-Item -Force $dz
  }
  $yt = Join-Path $Bin 'yt-dlp.exe'
  if (-not (Test-Path $yt)) {
    Log 'Fetching yt-dlp'
    Invoke-WebRequest -TimeoutSec 900 -UseBasicParsing 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe' -OutFile $yt
  }
  $ff = Join-Path $Bin 'ffmpeg.exe'
  if (-not (Test-Path $ff)) {
    Log 'Fetching ffmpeg'
    $zip = Join-Path $Tmp 'ffmpeg.zip'
    $out = Join-Path $Tmp 'ff'
    Invoke-WebRequest -TimeoutSec 900 -UseBasicParsing 'https://github.com/yt-dlp/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip' -OutFile $zip
    Expand-Archive -Path $zip -DestinationPath $out -Force
    Get-ChildItem -Path $out -Recurse -Filter 'ffmpeg.exe' | Select-Object -First 1 | Copy-Item -Destination $ff
    Get-ChildItem -Path $out -Recurse -Filter 'ffprobe.exe' | Select-Object -First 1 | Copy-Item -Destination (Join-Path $Bin 'ffprobe.exe')
    Remove-Item -Recurse -Force $out, $zip
  }
}

function Post([string]$path, $body) {
  $json = if ($body) { $body | ConvertTo-Json -Compress } else { '{}' }
  Invoke-RestMethod -TimeoutSec 60 -Method Post -Uri "$Site$path" -Headers $Headers -ContentType 'application/json' -Body $json
}

# Read exactly $n bytes (fewer only at the end of the file).
function Read-Full($fs, [int]$n) {
  $buf = New-Object byte[] $n
  $got = 0
  while ($got -lt $n) {
    $r = $fs.Read($buf, $got, $n - $got)
    if ($r -le 0) { break }
    $got += $r
  }
  if ($got -eq $n) { return ,$buf }
  $out = New-Object byte[] $got
  [Array]::Copy($buf, $out, $got)
  return ,$out
}

# Run yt-dlp as its own process with a time limit (version 4, 2026-12-16:
# the agent went silent for a day and a half, most likely stuck on one
# download). yt-dlp writes warnings to stderr; with 'Stop' PowerShell took the
# first warning as fatal (version 3), so here a warning is only logged. "--"
# keeps the address from being read as an option. Returns what it printed.
function Run-Yt($id, [string[]]$ytArgs) {
  $yt = Join-Path $Bin 'yt-dlp.exe'
  $ErrorActionPreference = 'Continue'
  $argLine = ($ytArgs | ForEach-Object { '"' + ($_ -replace '"', '\"') + '"' }) -join ' '
  $so = Join-Path $Tmp ("{0}.out.txt" -f $id)
  $se = Join-Path $Tmp ("{0}.err.txt" -f $id)
  $p = Start-Process -FilePath $yt -ArgumentList $argLine -NoNewWindow -PassThru -RedirectStandardOutput $so -RedirectStandardError $se
  $over = $false
  if (-not $p.WaitForExit($YtMaxMs)) {
    Log ("yt-dlp ran over {0} minutes; stopping it" -f ($YtMaxMs / 60000))
    & taskkill.exe /T /F /PID $p.Id 2>&1 | Out-Null
    $over = $true
  }
  $out = if (Test-Path $so) { [IO.File]::ReadAllText($so) } else { '' }
  $err = @(Get-Content -ErrorAction SilentlyContinue $se | Where-Object { $_ })
  if ($over) { $err += 'ERROR: The download ran over the time limit and was stopped' }
  $err | ForEach-Object { Log "$_" }
  Remove-Item -Force -ErrorAction SilentlyContinue $so, $se
  return @{ out = $out; err = $err }
}

# The line that says why: yt-dlp's last ERROR, else its last line.
function Why($said, [string]$fallback) {
  $why = ($said | Where-Object { $_ -cmatch '^ERROR' } | Select-Object -Last 1)
  if (-not $why) { $why = ($said | Select-Object -Last 1) }
  if (-not $why) { $why = $fallback }
  return "$why"
}

# Upload a finished file in equal parts, then say it is whole.
function Upload-File($job, [string]$path) {
  $secs = & (Join-Path $Bin 'ffprobe.exe') -v error -show_entries format=duration -of csv=p=0 $path
  Post ("/fetcher/{0}/begin" -f $job.id) $null | Out-Null
  $fs = [IO.File]::OpenRead($path)
  $n = 0
  try {
    while ($fs.Position -lt $fs.Length) {
      $bytes = Read-Full $fs $PartBytes
      $n++
      for ($t = 0; $t -lt 4; $t++) {
        try {
          Invoke-RestMethod -TimeoutSec 300 -Method Put -Uri ("{0}/fetcher/{1}/part/{2}" -f $Site, $job.id, $n) -Headers $Headers -ContentType 'application/octet-stream' -Body $bytes | Out-Null
          break
        } catch {
          if ($t -eq 3) { throw }
          Start-Sleep -Seconds (10 * ($t + 1))
        }
      }
    }
  } finally { $fs.Close() }
  $r = Post ("/fetcher/{0}/finish" -f $job.id) @{ seconds = [double]$secs; parts = $n }
  Log ("Uploaded {0}: {1}" -f $job.id, $r.line)
  Remove-Item -Force -ErrorAction SilentlyContinue $path
}

function Run-Job($job) {
  $mode = if ($job.mode) { "$($job.mode)" } else { 'video' }
  $out = Join-Path $Tmp ("{0}.mp4" -f $job.id)
  Remove-Item -Force -ErrorAction SilentlyContinue $out
  Log ("Job {0}: {1} {2}" -f $job.id, $mode, $job.url)
  $common = @('--no-playlist', '--no-progress', '--no-part', '--socket-timeout', '30', '--match-filter', '!is_live')

  # Version 5 (2026-12-20): a Kick channel's past streams, read by yt-dlp
  # (it reads Kick's pages the way a browser does) and sent back as JSON.
  if ($mode -eq 'list') {
    $r = Run-Yt $job.id @('--flat-playlist', '-J', '--no-progress', '--socket-timeout', '30', '--', $job.url)
    $json = "$($r.out)".Trim()
    if (-not $json.StartsWith('{')) {
      Post ("/fetcher/{0}/fail" -f $job.id) @{ error = (Why $r.err 'yt-dlp read no list') } | Out-Null
      return
    }
    $res = Invoke-RestMethod -TimeoutSec 120 -Method Post -Uri ("{0}/fetcher/{1}/result" -f $Site, $job.id) -Headers $Headers -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($json))
    Log ("Sent the list {0}: {1}" -f $job.id, $res.line)
    return
  }

  # A whole stream's sound only, for transcribing: the smallest copy, then
  # its sound as mono MP3 at 32 kb/s (about 15 MB an hour), which can be
  # entered anywhere without reading an index (version 6).
  if ($mode -eq 'audio') {
    $raw = Join-Path $Tmp ("{0}.raw.mp4" -f $job.id)
    Remove-Item -Force -ErrorAction SilentlyContinue $raw
    $r = Run-Yt $job.id ($common + @('-N', '8', '-f', 'ba/worst', '--ffmpeg-location', $Bin, '-o', $raw, '--', $job.url))
    if (-not (Test-Path $raw)) {
      Post ("/fetcher/{0}/fail" -f $job.id) @{ error = (Why $r.err 'yt-dlp made no file') } | Out-Null
      return
    }
    $ErrorActionPreference = 'Continue'
    & (Join-Path $Bin 'ffmpeg.exe') -v error -y -i $raw -vn -ac 1 -ar 16000 -c:a libmp3lame -b:a 32k -f mp3 $out 2>&1 | ForEach-Object { Log "$_" }
    Remove-Item -Force -ErrorAction SilentlyContinue $raw
    if (-not (Test-Path $out)) {
      Post ("/fetcher/{0}/fail" -f $job.id) @{ error = 'ffmpeg could not take the sound out' } | Out-Null
      return
    }
    Upload-File $job $out
    return
  }

  # The video of one stretch, at 720p at most, cut where it was asked.
  if ($mode -eq 'section') {
    $from = [double]$job.from
    $to = [double]$job.to
    $sec = "*{0}-{1}" -f [Math]::Floor($from), [Math]::Ceiling($to)
    $r = Run-Yt $job.id ($common + @('-N', '8', '-f', 'bv*[height<=720]+ba/b[height<=720]/b', '--download-sections', $sec, '--force-keyframes-at-cuts', '--merge-output-format', 'mp4', '--ffmpeg-location', $Bin, '-o', $out, '--', $job.url))
    if (-not (Test-Path $out)) {
      Post ("/fetcher/{0}/fail" -f $job.id) @{ error = (Why $r.err 'yt-dlp made no file') } | Out-Null
      return
    }
    Upload-File $job $out
    return
  }

  # A whole video, 720p at most.
  $fmt = 'bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720][ext=mp4]/bv*[height<=720]+ba/b'
  $r = Run-Yt $job.id ($common + @('-f', $fmt, '--merge-output-format', 'mp4', '--ffmpeg-location', $Bin, '-o', $out, '--', $job.url))
  if (-not (Test-Path $out)) {
    Post ("/fetcher/{0}/fail" -f $job.id) @{ error = (Why $r.err 'yt-dlp made no file') } | Out-Null
    return
  }
  Upload-File $job $out
}

Log ("Started, version {0}" -f $Version)
$updated = Get-Date '2000-01-01'
while ($true) {
  try {
    Ensure-Tools
    if (((Get-Date) - $updated).TotalHours -ge 24) {
      & { $ErrorActionPreference = 'Continue'; & (Join-Path $Bin 'yt-dlp.exe') -U 2>&1 | ForEach-Object { Log "$_" } }
      $updated = Get-Date
    }
    $next = Invoke-RestMethod -TimeoutSec 60 -Uri ("{0}/fetcher/next?v={1}" -f $Site, $Version) -Headers $Headers
    if ($next.agent -and $next.agent -ne $Version) {
      Log ("Updating to version {0}" -f $next.agent)
      Invoke-WebRequest -TimeoutSec 60 -UseBasicParsing "$Site/fetcher/agent.ps1" -OutFile (Join-Path $Dir 'agent.ps1')
      $mutex.ReleaseMutex()
      Start-Process -WindowStyle Hidden powershell.exe -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $Dir 'agent.ps1'))
      exit 0
    }
    if ($next.id) {
      try { Run-Job $next } catch {
        Log ("Job {0} failed: {1}" -f $next.id, $_.Exception.Message)
        try { Post ("/fetcher/{0}/fail" -f $next.id) @{ error = $_.Exception.Message } | Out-Null } catch {}
      }
    } else { Start-Sleep -Seconds 60 }
  } catch {
    Log ("Error: {0}" -f $_.Exception.Message)
    Start-Sleep -Seconds 120
  }
}
`;

/** The installer, with the token written in. Run once in PowerShell. */
export function installPs1(token: string): string {
  return `# Canopticon home downloader: installer. Run once.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Dir = Join-Path $env:LOCALAPPDATA 'CanopticonFetcher'
New-Item -ItemType Directory -Force -Path $Dir | Out-Null
Set-Content -Path (Join-Path $Dir 'token.txt') -Value '${token.replace(/[^0-9a-f]/g, "")}'
Invoke-WebRequest -UseBasicParsing '${SITE}/fetcher/agent.ps1' -OutFile (Join-Path $Dir 'agent.ps1')
$startup = [Environment]::GetFolderPath('Startup')
$vbs = Join-Path $startup 'Canopticon Fetcher.vbs'
$cmd = 'powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File ""' + (Join-Path $Dir 'agent.ps1') + '""'
Set-Content -Path $vbs -Value ('CreateObject("WScript.Shell").Run "' + $cmd + '", 0, False')
Start-Process -WindowStyle Hidden powershell.exe -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $Dir 'agent.ps1'))
Write-Host ''
Write-Host 'The Canopticon home downloader is installed and running.'
Write-Host 'It starts by itself when you sign in to Windows. Its log is in' $Dir
Write-Host 'The first run downloads yt-dlp, ffmpeg and Deno into that folder (about 200 MB).'
`;
}

/** Removes it: the Startup entry, the running agent, its folder. */
export const UNINSTALL_PS1 = `# Canopticon home downloader: remove it.
$Dir = Join-Path $env:LOCALAPPDATA 'CanopticonFetcher'
Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path ([Environment]::GetFolderPath('Startup')) 'Canopticon Fetcher.vbs')
Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" | Where-Object { $_.CommandLine -like '*CanopticonFetcher*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Start-Sleep -Seconds 2
Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $Dir
Write-Host 'The Canopticon home downloader is removed.'
`;
