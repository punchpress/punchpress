import path from "node:path";
import { rollup } from "rollup";
import { dts } from "rollup-plugin-dts";

const root = path.resolve(import.meta.dirname, "..");

const bundle = await rollup({
  external: [/^react($|\/)/, /^react-dom($|\/)/, /\.css$/],
  input: path.join(root, "src/index.ts"),
  plugins: [dts({ tsconfig: path.join(root, "tsconfig.json") })],
});

await bundle.write({ file: path.join(root, "dist/index.d.ts"), format: "es" });
await bundle.close();
