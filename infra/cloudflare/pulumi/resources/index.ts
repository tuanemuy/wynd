import * as cloudflare from "@pulumi/cloudflare";
import * as pulumi from "@pulumi/pulumi";

const config = new pulumi.Config();
const accountId = config.require("accountId");
const zoneName = config.require("zoneName");
const appHostname = config.require("appHostname");
const appUrl = config.require("appUrl");
const prefix = config.require("resourcePrefix");

// The domain also serves other sites and mail, so it is not managed here: a
// stack that owned it would take all of it down with itself.
const zone = cloudflare.getZoneOutput({ accountId, name: zoneName });

const db = new cloudflare.D1Database(
  "db",
  {
    accountId,
    name: `${prefix}-d1`,
  },
  // D1 is the system of record — refuse accidental destroy.
  { protect: true },
);

const images = new cloudflare.R2Bucket(
  "images",
  {
    accountId,
    name: `${prefix}-images`,
  },
  // The photos exist nowhere else — refuse accidental destroy.
  { protect: true },
);

// Holds only a copy of the map data, so it may be destroyed.
const map = new cloudflare.R2Bucket("map", {
  accountId,
  name: `${prefix}-map`,
});

export const exportedAccountId = accountId;
export const zoneId = zone.id;
export const databaseId = db.id;
export const databaseName = db.name;
export const imagesBucketName = images.name;
export const mapBucketName = map.name;
export const exportedAppUrl = appUrl;
export const exportedAppHostname = appHostname;
export const exportedPrefix = prefix;
