/** The university's own emblem: the S, the U and the T of its logo, taken from the logo itself and
 * never redrawn. It stands beside the name, small. On a dark ground its colours are lighter. */
export const Mark = ({ size = 26, on }: { size?: number; on?: "dark" }) => (
  <>
    {!on && (
      <img src={`${import.meta.env.BASE_URL}brand/emblem.svg`} alt="" width={size} height={size} className="for-light emblem" />
    )}
    <img
      src={`${import.meta.env.BASE_URL}brand/emblem-dark.svg`}
      alt=""
      width={size}
      height={size}
      className={on ? "emblem" : "for-dark emblem"}
    />
  </>
);
