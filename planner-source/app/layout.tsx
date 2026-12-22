import type { Metadata,Viewport } from 'next';
import Script from 'next/script';
import './style.css';
const base='/personal-todo-list/planner';
export const metadata: Metadata = {title:'Personal OS · 规划工作台',description:'个人日历、待办、长期目标。',manifest:base+'/manifest.webmanifest',robots:{index:false,follow:false},appleWebApp:{capable:true,title:'Personal OS',statusBarStyle:'default'},icons:{icon:base+'/favicon-2d-v1.png',apple:base+'/apple-touch-2d-v1.png'},other:{'personal-os-release':'planner-20261222-fast-interactions'}};
export const viewport:Viewport={themeColor:'#fffdf1',viewportFit:'cover'};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="zh-CN"><body><Script src="/personal-todo-list/runtime-config.js" strategy="beforeInteractive"/>{children}</body></html>}
