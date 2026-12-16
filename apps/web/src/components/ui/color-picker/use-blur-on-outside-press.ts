const registeredInputs = new WeakSet<HTMLInputElement>();
let outsidePressListenerAttached = false;

const handleOutsidePointerDown = (event: PointerEvent) => {
  const activeElement = document.activeElement;

  if (
    !(activeElement instanceof HTMLInputElement) ||
    !registeredInputs.has(activeElement) ||
    (event.target instanceof Node && activeElement.contains(event.target))
  ) {
    return;
  }

  activeElement.blur();
};

export const registerBlurOnOutsidePress = (input: HTMLInputElement) => {
  registeredInputs.add(input);

  if (!outsidePressListenerAttached && typeof document !== "undefined") {
    outsidePressListenerAttached = true;
    document.addEventListener("pointerdown", handleOutsidePointerDown, true);
  }
};
