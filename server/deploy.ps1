# Rebuild the image and redeploy the Cloud Run job and service (ticket 03).
# Run from server\ :  powershell -ExecutionPolicy Bypass -File deploy.ps1
# ASCII only: Windows PowerShell 5.1 misreads other characters.

Set-Location $PSScriptRoot
$env:CLOUDSDK_CONFIG = 'S:\CodingProject\WorkoutApp\.tools\gcloud-config'
$gcloud = 'S:\CodingProject\WorkoutApp\.tools\google-cloud-sdk\bin\gcloud.cmd'

function Stop-IfFailed($step) {
    if ($LASTEXITCODE -ne 0) {
        Write-Host "FAILED: $step (exit code $LASTEXITCODE)"
        exit 1
    }
}

if (-not (Test-Path $gcloud)) {
    Write-Host "FAILED: gcloud not found at $gcloud"
    exit 1
}

$project = "$(& $gcloud config get-value project)".Trim()
Stop-IfFailed 'reading the project id'
if (-not $project -or $project -eq '(unset)') {
    Write-Host 'FAILED: no project set. Run: gcloud config set project <project id>'
    exit 1
}

$region = 'us-central1'
$image = "$region-docker.pkg.dev/$project/video-import/server:latest"
$account = "video-import@$project.iam.gserviceaccount.com"
$job = "projects/$project/locations/$region/jobs/video-import-job"

Write-Host "Building $image"
& $gcloud builds submit --tag $image .
Stop-IfFailed 'building the image'

# The job goes first, so the service never points at a missing job.
Write-Host 'Deploying the job'
& $gcloud run jobs deploy video-import-job --image $image --region $region `
    --service-account $account --command python "--args=-m,v2r.job" `
    --memory 2Gi --cpu 1 --task-timeout 30m --max-retries 0 `
    --set-env-vars "V2R_STORAGE=gs://$project-data" `
    --set-secrets "GEMINI_API_KEY=gemini-api-key:latest"
Stop-IfFailed 'deploying the job'

Write-Host 'Deploying the service'
& $gcloud run deploy video-import --image $image --region $region `
    --service-account $account --allow-unauthenticated --max-instances 1 --memory 512Mi `
    --set-env-vars "V2R_STORAGE=gs://$project-data,V2R_LAUNCHER=cloudrun,V2R_JOB=$job,V2R_REFUSE=instagram" `
    --set-secrets "V2R_SECRET=connector-secret:latest"
Stop-IfFailed 'deploying the service'

# Read as JSON: a --format with parentheses can trip up gcloud.cmd.
$json = & $gcloud run services describe video-import --region $region --format json
Stop-IfFailed 'reading the service URL'
$url = ($json -join "`n" | ConvertFrom-Json).status.url
Write-Host "Done. Connector URL: $url/mcp"
