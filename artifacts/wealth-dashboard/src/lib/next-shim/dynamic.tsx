import { lazy, Suspense, type ComponentType } from "react";

type DynamicOptions = {
  ssr?: boolean;
  loading?: ComponentType<any>;
};

export default function dynamic(
  loader: () => Promise<any>,
  options: DynamicOptions = {},
) {
  const LazyComponent = lazy(() =>
    loader().then((m) => ({ default: (m && m.default) || m })),
  );
  const Loading = options.loading;
  return function DynamicComponent(props: any) {
    return (
      <Suspense fallback={Loading ? <Loading /> : null}>
        <LazyComponent {...props} />
      </Suspense>
    );
  };
}
