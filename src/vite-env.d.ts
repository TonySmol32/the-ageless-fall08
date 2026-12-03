/// <reference types="vite/client" />

declare module "*.rpy?raw" {
  const src: string;
  export default src;
}
