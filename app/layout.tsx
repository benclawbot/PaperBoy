import type { Metadata } from 'next';
import './globals.css';
export const metadata:Metadata={title:'PaperBoy — Your personal news magazine',description:'A personal magazine for AI, technology and crypto. Follow your sources, save stories and read in your own rhythm.',icons:{icon:'/favicon.svg',shortcut:'/favicon.svg'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" data-theme="dark" suppressHydrationWarning><body>{children}</body></html>}
