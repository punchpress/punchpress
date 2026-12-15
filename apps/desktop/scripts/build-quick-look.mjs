import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { Arch } from "electron-builder";

const run = promisify(execFile);
const directory = fileURLToPath(new URL("../quick-look/", import.meta.url));

const extensionInfo = (name, point, appInfo) => ({
  CFBundleIdentifier: appInfo.id + "." + name,
  CFBundleExecutable: name,
  CFBundleName: name,
  CFBundlePackageType: "XPC!",
  CFBundleShortVersionString: appInfo.version,
  CFBundleVersion: appInfo.buildVersion,
  LSMinimumSystemVersion: "12.0",
  NSExtension: {
    NSExtensionAttributes: {
      QLSupportedContentTypes: ["build.punchpress.design"],
      ...(point === "thumbnail" ? { QLThumbnailMinimumDimension: 0 } : {}),
    },
    NSExtensionPointIdentifier: "com.apple.quicklook." + point,
    NSExtensionPrincipalClass: name,
  },
});

const signingIdentity = async (packager) => {
  const configured = packager.platformSpecificBuildOptions.identity;
  if (
    configured === null ||
    configured === "-" ||
    process.env.CSC_IDENTITY_AUTO_DISCOVERY === "false"
  )
    return "-";
  const { stdout } = await run("security", [
    "find-identity",
    "-v",
    "-p",
    "codesigning",
  ]);
  const qualifier =
    configured || process.env.CSC_NAME || process.env.APPLE_TEAM_ID;
  const identities = stdout
    .split("\n")
    .filter(
      (line) =>
        line.includes("Developer ID Application:") &&
        (!qualifier || line.includes(qualifier))
    );
  if (!identities.length && !qualifier) return "-";
  const match = identities[0]?.match(/\b[A-Fa-f0-9]{40}\b/);
  if (!match || identities.length !== 1)
    throw new Error(
      "Specify one Developer ID Application identity for Quick Look."
    );
  return match[0];
};

export default async function buildQuickLook({
  arch,
  appOutDir,
  electronPlatformName,
  packager,
}) {
  if (electronPlatformName !== "darwin") return;
  const { appInfo } = packager;
  const identity = await signingIdentity(packager);
  const plugins = path.join(
    appOutDir,
    appInfo.productFilename + ".app",
    "Contents",
    "PlugIns"
  );
  const cpu = Arch[arch] === "arm64" ? "arm64" : "x86_64";
  for (const [name, point] of [
    ["DesignThumbnail", "thumbnail"],
    ["DesignQuickLook", "preview"],
  ]) {
    const bundle = path.join(plugins, name + ".appex");
    const contents = path.join(bundle, "Contents");
    const bin = path.join(contents, "MacOS");
    await mkdir(bin, { recursive: true });
    const info = path.join(contents, "Info.plist");
    await writeFile(info, JSON.stringify(extensionInfo(name, point, appInfo)));
    await run("plutil", ["-convert", "xml1", info]);
    await run("xcrun", [
      "swiftc",
      "-O",
      "-application-extension",
      "-parse-as-library",
      "-target",
      cpu + "-apple-macos12.0",
      "-Xlinker",
      "-e",
      "-Xlinker",
      "_NSExtensionMain",
      path.join(directory, "DesignPreview.swift"),
      path.join(directory, name + ".swift"),
      "-o",
      path.join(bin, name),
    ]);
    await run("codesign", [
      "--force",
      "--sign",
      identity,
      "--options",
      "runtime",
      ...(identity === "-" ? [] : ["--timestamp"]),
      "--entitlements",
      path.join(directory, "entitlements.plist"),
      bundle,
    ]);
  }
}
