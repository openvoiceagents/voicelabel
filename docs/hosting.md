# Where to host

The platform runs on the owner's own server. Any Linux VPS or on-prem machine works if it meets the engine's `requirements` in `engines/<id>/engine.json` (Dograh: 4 vCPU, 8 GB RAM), runs Ubuntu or Debian, and has a **public IPv4** that WebRTC, TURN and phone providers can reach directly. The ports to open and one-line setups for AWS, Azure and Google Cloud are in [deploy/README.md](../deploy/README.md).

## Typical choices

| Provider | Fits when | Notes |
|---|---|---|
| Hetzner Cloud | Lowest cost in EU/US | 4 vCPU / 8 GB is among the cheapest options |
| DigitalOcean, Vultr, Linode | Simple VPS, many regions | Basic droplet/instance sizes are enough |
| AWS (EC2, Lightsail), GCP, Azure | The owner already runs on a hyperscaler, or needs a specific region (e.g. Mumbai for India) | Use the one-line setups in [deploy/](../deploy/) |
| Indian clouds (E2E Networks and others) | Data must stay in India | Same requirements |
| On-prem / own data center | Strict data residency | Needs a public IP or port forwarding for the ports above |

## Not suitable

- Serverless or PaaS platforms that do not expose UDP ports or a fixed public IP.
- A laptop behind home NAT: fine for trying the UI and browser test calls, not for phone calls.

Latency matters for voice: pick a region close to the people who will be called and to the AI providers in use.
