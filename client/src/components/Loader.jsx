import { CardSkeleton, Skeleton } from "./ui/Skeleton";

export default function Loader({ text = "Loading..." }) {
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-10" aria-busy="true" aria-label={text}>
      <Skeleton className="h-7 w-48" />
      <CardSkeleton />
      <CardSkeleton />
    </div>
  );
}
