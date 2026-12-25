// One stroke icon set, drawn on a 24 grid.
const make = (body, extra) => () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...extra}>{body}</svg>
);
export const Back = make(<path d="m9 5 7 7-7 7" />);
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

/** Three sheets settling into one page, with a last line that is still being written. */
export const Logo = ({ size = 32 }) => <img className="logo" src="icon.svg" width={size} height={size} alt="" />;
