import type { Metadata,Viewport } from 'next';
import Script from 'next/script';
import './style.css';
const base='/personal-todo-list/planner';
export const metadata: Metadata = {title:'Personal OS · 规划工作台',description:'个人日历、待办、长期目标。',manifest:base+'/manifest.webmanifest',robots:{index:false,follow:false},appleWebApp:{capable:true,title:'Personal OS',statusBarStyle:'default'},icons:{icon:base+'/icon.svg?v=brand3',apple:base+'/apple-touch-icon.png?v=brand3'},other:{'personal-os-release':'planner-20261214-v3'}};
export const viewport:Viewport={themeColor:'#131a32',viewportFit:'cover'};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="zh-CN"><body><Script src="/personal-todo-list/runtime-config.js" strategy="beforeInteractive"/>{children}</body></html>}
