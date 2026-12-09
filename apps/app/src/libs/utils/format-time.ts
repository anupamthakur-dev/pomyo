export function formatFocusTime(ms: number) {
   const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { hours, minutes, seconds };
}

export function formatDate(date: string | number): string {
  const today = new Date();
  const then = new Date(date);

  
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  
  if (then.toDateString() === today.toDateString()) {
    return "Today";
  }

  if (then.toDateString() === yesterday.toDateString()) {
    return "Yesterday";
  }

  return then.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function getTime(timestamp:number,options?:Intl.DateTimeFormatOptions){
  return new Date(timestamp).toLocaleTimeString("en-IN",options)
}
