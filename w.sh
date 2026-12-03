set -e
P=dunnga-yayin; R=Melihoguzhan/dunnga; SA=play-yukleme@$P.iam.gserviceaccount.com
gcloud config set project $P -q
PN=$(gcloud projects describe $P --format='value(projectNumber)')
gcloud iam workload-identity-pools providers describe github --location=global --workload-identity-pool=github >/dev/null 2>&1 || \
gcloud iam workload-identity-pools providers create-oidc github --location=global --workload-identity-pool=github \
 --display-name=github --issuer-uri=https://token.actions.githubusercontent.com \
 --attribute-mapping=google.subject=assertion.sub,attribute.repository=assertion.repository \
 --attribute-condition="assertion.repository=='$R'"
gcloud iam service-accounts add-iam-policy-binding $SA --role=roles/iam.workloadIdentityUser \
 --member=principalSet://iam.googleapis.com/projects/$PN/locations/global/workloadIdentityPools/github/attribute.repository/$R -q >/dev/null
echo "TAMAM PN=$PN"
