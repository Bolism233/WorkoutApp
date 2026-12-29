# video2routine setup: Python packages + ffmpeg (ASCII only for Windows PowerShell 5.1)
Write-Host "== Python version ==" -ForegroundColor Cyan
python --version
Write-Host "== Installing google-genai and yt-dlp ==" -ForegroundColor Cyan
python -m pip install --upgrade google-genai yt-dlp
Write-Host "== ffmpeg ==" -ForegroundColor Cyan
if (Get-Command ffmpeg -ErrorAction SilentlyContinue) {
    Write-Host "ffmpeg is already installed"
} else {
    winget install --id Gyan.FFmpeg -e
}
Write-Host "== GEMINI_API_KEY ==" -ForegroundColor Cyan
if ([Environment]::GetEnvironmentVariable('GEMINI_API_KEY', 'User')) {
    Write-Host "GEMINI_API_KEY is set"
} else {
    Write-Host 'GEMINI_API_KEY is NOT set. Run: setx GEMINI_API_KEY "your-key"  then open a new PowerShell window.' -ForegroundColor Yellow
}
Write-Host "== DONE ==" -ForegroundColor Green
