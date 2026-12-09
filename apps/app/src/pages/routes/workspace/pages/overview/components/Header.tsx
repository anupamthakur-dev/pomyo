import { AnimatePresence } from "motion/react";
import type { ReactNode } from "react";

export default function Header({children}:{children:ReactNode}){
  
    return <div className="flex flex-wrap gap-4">
        <AnimatePresence>
  {children}
  </AnimatePresence>
    </div>

}