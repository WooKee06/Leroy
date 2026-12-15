import Skeleton from "./Skeleton";
import styles from "./ProductSkeletons.module.scss";

function cx(...values: Array<string | false | undefined>) {
  return values.filter(Boolean).join(" ");
}

export function ProductCardSkeleton({
  variant = "medium",
}: {
  variant?: "small" | "medium";
}) {
  const small = variant === "small";

  return (
    <div className={cx(styles.productCard, small && styles.productCardSmall)}>
      <Skeleton className={styles.productImage} />
      <div className={styles.productInfo}>
        <Skeleton className={styles.productName} />
        <Skeleton className={styles.productPrice} />
        {!small && <Skeleton className={styles.productSeller} />}
        <Skeleton className={styles.productButton} />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({
  count = 6,
  variant = "medium",
  className,
}: {
  count?: number;
  variant?: "small" | "medium";
  className?: string;
}) {
  return (
    <div className={cx(styles.grid, className)} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <ProductCardSkeleton key={index} variant={variant} />
      ))}
    </div>
  );
}
