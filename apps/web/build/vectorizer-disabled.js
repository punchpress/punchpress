const unavailable = () => {
  throw new Error("This build does not include the vectorizer.");
};

export { unavailable as prepareTraceColors, unavailable as vectorize };
