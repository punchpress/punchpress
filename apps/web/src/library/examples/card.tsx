import {
  Card,
  CardDescription,
  CardFooter,
  CardFrame,
  CardFrameHeader,
  CardFrameTitle,
  CardHeader,
  CardPanel,
  CardTitle,
} from "@/components/ui/card";

export const Example = () => (
  <CardFrame className="w-64">
    <CardFrameHeader>
      <CardFrameTitle>Document</CardFrameTitle>
    </CardFrameHeader>
    <Card>
      <CardHeader>
        <CardTitle>Island Lights</CardTitle>
        <CardDescription>4500 × 5400 px</CardDescription>
      </CardHeader>
      <CardPanel>
        <div className="flex h-12 overflow-hidden rounded-sm">
          {["#07373b", "#15a98c", "#ff6258", "#ffcc41"].map((c) => (
            <i className="grow" key={c} style={{ backgroundColor: c }} />
          ))}
        </div>
      </CardPanel>
      <CardFooter>4 document colors</CardFooter>
    </Card>
  </CardFrame>
);
