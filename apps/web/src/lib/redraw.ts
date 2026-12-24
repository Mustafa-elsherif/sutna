let draw: () => void = () => {};
/** Draw everything again, as a change of language needs. */
export const redraw = (): void => draw();
export const onRedraw = (how: () => void): void => {
  draw = how;
};
