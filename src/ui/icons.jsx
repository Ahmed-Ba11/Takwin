// One stroke icon set, drawn on a 24 grid.
const make = (body, extra) => () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...extra}>{body}</svg>
);
export const Back = make(<path d="m9 5 7 7-7 7" />);
export const Book = make(<><path d="M5 5.500A2.500 2.500 0 0 1 7.500 3H19v15H7.500A2.500 2.500 0 0 0 5 20.500z" /><path d="M5 20.500A2.500 2.500 0 0 0 7.500 21H19v-3M9.500 8h5.500" /></>);
export const Next = make(<path d="m15 5-7 7 7 7" />);
export const Close = make(<path d="M6 6l12 12M18 6 6 18" />);
export const Undo = make(<path d="M15 14l5-5-5-5M20 9H9.500a5.500 5.500 0 0 0 0 11H13" />);
export const Redo = make(<path d="M9 14 4 9l5-5M4 9h10.500a5.500 5.500 0 0 1 0 11H11" />);
export const Eye = make(<><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z" /><circle cx="12" cy="12" r="2.800" /></>);
export const Share = make(<path d="M12 15V3.500M8 7l4-3.500L16 7M7 11H5.500v9.500h13V11H17" />);
export const Plus = make(<path d="M12 5v14M5 12h14" />);
export const Pen = make(<path d="M4 20l1-4.500L16.500 4a2 2 0 0 1 2.800 0l.7.700a2 2 0 0 1 0 2.800L8.500 19 4 20ZM14 6.500l3.500 3.500" />);
export const Format = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.500 19 8.500 5l6 14M4.700 14h7.600" /><circle cx="18.200" cy="15.800" r="3.200" /><path d="M21.400 12.500V19" /></svg>
);
export const Bold = make(<path d="M7 5h6a3.500 3.500 0 0 1 0 7H7zM7 12h7a3.500 3.500 0 0 1 0 7H7z" />, { strokeWidth: 2.4 });
export const Italic = make(<path d="M10 5h7M7 19h7M14 5l-4 14" />);
export const Underline = make(<path d="M7 4v7a5 5 0 0 0 10 0V4M6 20h12" />);
export const Strike = make(<path d="M4 12h16M16.500 7.500C16 5.800 14.300 5 12 5c-2.600 0-4.500 1.200-4.500 3.200 0 1.200.6 2 1.700 2.600M7.500 16c.4 1.900 2.100 3 4.700 3 2.700 0 4.600-1.200 4.600-3.300 0-.5-.1-.9-.300-1.300" />);
export const Marker = make(<><path d="m9 14-3 3v2h4l2-2M9 14l3 3M9 14l8-9.500a1.800 1.800 0 0 1 2.600 0l.4.400a1.800 1.800 0 0 1 0 2.600L12 17" /><path d="M4 21.500h16" /></>);
export const LinkIcon = make(<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1" />);
export const List = make(<path d="M4 6h12M4 12h12M4 18h12M20 6h.01M20 12h.01M20 18h.01" />);
export const Eraser = make(<path d="m8.500 19.500-4.700-4.700a1.500 1.500 0 0 1 0-2.100l8.400-8.400a1.500 1.500 0 0 1 2.100 0l5.400 5.400a1.500 1.500 0 0 1 0 2.100L12 19.500M8 8.500l7.500 7.500M8.500 19.500H20" />);
export const Keyboard = make(<><rect x="2.500" y="5" width="19" height="11" rx="2.500" /><path d="M6 8.500h.01M9.500 8.500h.01M13 8.500h.01M16.500 8.500h.01M8 12.500h8M10 19.500l2 2 2-2" /></>);
export const Picture = make(<><rect x="3" y="4.500" width="18" height="15" rx="3" /><circle cx="8.500" cy="9.500" r="1.500" /><path d="m4 17 5-4.500 3.500 3 3-2.500 5 4" /></>);
export const Up = make(<path d="M12 19V5M6 11l6-6 6 6" />);
export const Down = make(<path d="M12 5v14M6 13l6 6 6-6" />);
export const Copy = make(<><rect x="8" y="8" width="12" height="12" rx="3" /><path d="M16 8V6.500A2.500 2.500 0 0 0 13.500 4h-7A2.500 2.500 0 0 0 4 6.500v7A2.500 2.500 0 0 0 6.500 16H8" /></>);
export const Trash = make(<path d="M4 7h16M9.500 7V4.500h5V7M6.500 7l.8 12.500h9.400L17.500 7M10 11v5M14 11v5" />);
export const Check = make(<path d="m5 12.500 4.500 4.500L19 7.500" />);
export const Cards = make(<><rect x="3.500" y="7.500" width="12" height="13" rx="2.500" /><path d="M8 4.500 18 3.600a2.300 2.300 0 0 1 2.500 2.100l.9 10.300" /></>);
export const Shuffle = make(<path d="M20 11a8 8 0 1 0-2.300 6M20 5v6h-6" />);
export const File = make(<path d="M13.500 3.500H7A2.500 2.500 0 0 0 4.500 6v12A2.500 2.500 0 0 0 7 20.500h10a2.500 2.500 0 0 0 2.500-2.500V9.500zM13.500 3.500v6h6" />);
export const Text = make(<path d="M4 6h16M4 12h16M10 18h10" />);
export const Page = make(<><rect x="5" y="3.500" width="14" height="17" rx="2.500" /><path d="M9 8h6M9 12h6M12 16h3" /></>);
export const AlStart = make(<path d="M4 6h16M10 12h10M6 18h14" />);
export const AlCenter = make(<path d="M4 6h16M7 12h10M5.500 18h13" />);
export const AlEnd = make(<path d="M4 6h16M4 12h10M4 18h14" />);
export const AlJustify = make(<path d="M4 6h16M4 12h16M4 18h16" />);

export const Drop = make(<path d="M12 3.500c3.500 4 6 7 6 10.200a6 6 0 0 1-12 0C6 10.500 8.500 7.500 12 3.500Z" />);
export const Spark = make(<path d="M11 4c.8 5 2.500 6.900 7.500 7.700-5 .8-6.700 2.700-7.500 7.700-.8-5-2.500-6.900-7.500-7.700C8.500 10.900 10.200 9 11 4ZM19 3v4M21 5h-4" />);
export const Stretch = make(<path d="M3 15h18M3 15c0-3 1-5 3-5M21 15c0-3-1-5-3-5M8 19l-2.500 0M16 19l2.500 0" />);
export const Dots = make(<path d="M5 12h.01M12 12h.01M19 12h.01" />, { strokeWidth: 3 });
export const Layout = make(<><rect x="4" y="3.500" width="16" height="17" rx="3" /><path d="M4 10h16M9 10v10.500" /></>);
export const Palette = make(<><path d="M12 3.500a8.500 8.500 0 1 0 0 17c1.500 0 2-1 1.600-2.200-.5-1.500.4-2.800 2-2.800H18c1.700 0 2.500-1.300 2.500-3.300 0-4.900-3.900-8.700-8.500-8.700Z" /><path d="M8 12h.01M10 8h.01M14.500 7.800h.01" strokeWidth="2.600" /></>);
export const Front = make(<><rect x="4" y="4" width="11" height="11" rx="2.500" /><path d="M19.500 9v8a2.500 2.500 0 0 1-2.500 2.500H9" /></>);
export const Play = make(<path d="M16.500 12 8 17V7z" />);
/** Three sheets laid over each other, the front one of glass. */
export const Logo = ({ size = 32 }) => (
  <svg className="logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lg-b" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fffdf8"/><stop offset="1" stopColor="#efe6d3"/></linearGradient><linearGradient id="lg-y" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ead0a0"/><stop offset="1" stopColor="#cda468"/></linearGradient><linearGradient id="lg-g" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#6b9c8b"/><stop offset="1" stopColor="#2f6354"/></linearGradient><linearGradient id="lg-w" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff" stopOpacity=".94"/><stop offset="1" stopColor="#fff" stopOpacity=".5"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="url(#lg-b)"/><rect x="17" y="10" width="33" height="23" rx="9" fill="url(#lg-y)"/><rect x="18.500" y="32" width="33" height="21" rx="8.500" fill="url(#lg-g)"/><rect x="11" y="20" width="34" height="23" rx="9" fill="url(#lg-w)" stroke="#fff" strokeWidth="1.600"/><path d="M36.500 28.500H25M36.500 35H19.500" stroke="#1f4a3d" strokeWidth="3.200" strokeLinecap="round"/></svg>
);
