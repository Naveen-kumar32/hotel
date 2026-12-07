/**
 * Image with lazy loading, intrinsic size (prevents layout shift) and an
 * optional focal point / zoom so one asset can be framed several ways.
 */
export default function Media({ image, className = '', eager = false, sizes = '100vw', style, ...rest }) {
  if (!image) return null;
  const { src, alt = '', width, height, focal, zoom } = image;

  return (
    <img
      className={`media ${className}`}
      src={src}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      style={{
        objectPosition: focal,
        ...(zoom ? { transform: `scale(${zoom})`, transformOrigin: focal } : null),
        ...style,
      }}
      {...rest}
    />
  );
}
