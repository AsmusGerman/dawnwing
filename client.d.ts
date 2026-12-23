/**
 * For styles in their own file. Add this to any .d.ts file of your project:
 *
 *     /// <reference types="dawnwing/client" />
 */
declare module '*?scoped' {
  /** The class for the root element of the component. */
  const name: string
  export default name
}
