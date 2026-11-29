import type { ReactNode, ButtonHTMLAttributes } from 'react';
export const Card = ({ children }: { children?: ReactNode }) => <section style={{ border: '1px solid #8884', borderRadius: 8, padding: 12 }}>{children}</section>;
export const CardTitle = ({ children }: { children?: ReactNode }) => <h3 style={{ margin: '0 0 8px' }}>{children}</h3>;
export const Btn = (p: ButtonHTMLAttributes<HTMLButtonElement>) => <button {...p} />;
