import * as cloudflare from "@pulumi/cloudflare";
import * as pulumi from "@pulumi/pulumi";

const resources = new pulumi.StackReference(
  `${pulumi.getOrganization()}/wynd-cf-resources/${pulumi.getStack()}`,
);
const hostname = resources.requireOutput("exportedAppHostname");

// Makes the DNS record and the certificate too. The Worker has to be there, so
// `wrangler deploy` must have run first.
new cloudflare.WorkersDomain("app", {
  accountId: resources.requireOutput("exportedAccountId"),
  zoneId: resources.requireOutput("zoneId"),
  hostname,
  service: resources.requireOutput("exportedPrefix"),
  environment: "production",
});

export const boundHostname = hostname;
