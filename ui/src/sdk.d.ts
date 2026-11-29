// Ambient types for the host-provided SDK (not installed; resolved by the dashboard's import map at runtime).
// Signatures follow https://kiro.dev/docs/crew/apps/sdk and are approximate where the docs are.
declare module '@kirocrew/app-sdk' {
  export interface AppApiClient { get(path: string): Promise<unknown> }
  export function useAppApi(): AppApiClient;
}
declare module '@kirocrew/app-sdk/ui' {
  import type { ReactNode, ButtonHTMLAttributes } from 'react';
  export function Card(p: { children?: ReactNode; className?: string }): JSX.Element;
  export function CardTitle(p: { children?: ReactNode }): JSX.Element;
  export function Btn(p: ButtonHTMLAttributes<HTMLButtonElement>): JSX.Element;
}
