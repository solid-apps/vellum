import { Crepe } from 'https://esm.sh/@milkdown/crepe@7.20.0?deps=codemirror@6.0.2';

export async function mountEditor(root, initial, onChange) {
  root.innerHTML = '';
  const crepe = new Crepe({
    root,
    defaultValue: initial,
    features: {
      [Crepe.Feature.Placeholder]: false,
    },
  });
  await crepe.create();

  let timer = null;
  crepe.on((listener) => {
    listener.markdownUpdated((_ctx, markdown) => {
      clearTimeout(timer);
      timer = setTimeout(() => onChange(markdown), 800);
    });
  });

  return () => {
    clearTimeout(timer);
    crepe.destroy();
  };
}
