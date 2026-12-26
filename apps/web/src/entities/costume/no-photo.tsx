/** Місце для фото, поки його не додали: костюм на замовлення могли ще не сфотографувати. */
export const NoPhoto = ({ className }: { className: string }) => (
  <div data-theme="dark" className={`stage grid place-items-center text-ink ${className}`}>
    <div className="text-center">
      <img src="/favicon.svg" alt="" className="mx-auto w-14 opacity-80" />
      <p className="mt-3 text-sm text-muted">Фото скоро буде</p>
    </div>
  </div>
);
