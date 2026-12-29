# Your branded voice platform on Google Cloud

<!-- The steps the "Open in Cloud Shell" button shows beside the terminal. -->

## Choose a project

Pick the Google Cloud project to put the server in:

<walkthrough-project-setup></walkthrough-project-setup>

```sh
gcloud config set project <walkthrough-project-id/>
```

## Create the server

For Dograh:

```sh
sh deploy/gcp/deploy.sh
```

For LiveKit, which also opens the phone ports:

```sh
sh deploy/gcp/deploy.sh --engine livekit
```

It takes about 3 minutes and creates one VM, a fixed IP and the firewall rules in this
project. Add `--zone asia-south1-a` or `--machine e2-standard-8` to change where or how big.

## Open the setup link

The command ends with a private setup link. Open it about 3 minutes later to name and
brand your platform and create the admin account. Keep the link to yourself: anyone who
has it can create the admin.

The last line shows how to delete everything if you want to start over.
