import { initials } from '../utils/initials';
import { toneOf } from '../utils/tone';

/** Product photo, or its initials on the category's colour when there is no photo. */
export default function Thumb({ product, className = '' }) {
  return (
    <span className={`thumb ${toneOf(product.category)} ${className}`} aria-hidden="true">
      {product.image ? <img src={product.image} alt="" loading="lazy" /> : initials(product.name)}
    </span>
  );
}
