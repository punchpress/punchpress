import {
  Autocomplete,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "@/components/ui/autocomplete";

export const Example = () => {
  const options = ["Avenir", "Baskerville", "Georgia", "Inter", "Merriweather"];
  return (
    <div className="w-60 rounded-lg border bg-card p-1">
      <Autocomplete inline items={options} open>
        <AutocompleteInput aria-label="Find a font" placeholder="Find a font" />
        <AutocompleteEmpty>No matches</AutocompleteEmpty>
        <AutocompleteList>
          {(name: string) => (
            <AutocompleteItem key={name} value={name}>
              {name}
            </AutocompleteItem>
          )}
        </AutocompleteList>
      </Autocomplete>
    </div>
  );
};
