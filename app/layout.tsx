import type { Metadata } from 'next';
import './globals.css';
export const metadata:Metadata={title:'PaperBoy — Your daily perspective',description:'Your personal edition. Choose any topic, discover RSS sources, save stories and read in your own rhythm.',icons:{icon:'/favicon.svg',shortcut:'/favicon.svg'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" data-theme="light" suppressHydrationWarning><body>{children}</body></html>}
