import { warpIcons } from "@/components/panels/properties/warp-icons";
export const Example = () => (
  <>
    {Object.values(warpIcons).map(({ icon: Icon, label }) => (
      <span className="grid justify-items-center gap-2 p-2" key={label}>
        <Icon className="size-(--field-segment-icon)" />
        {label}
      </span>
    ))}
  </>
);
