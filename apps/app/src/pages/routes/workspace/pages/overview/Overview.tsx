import { Button, Card, CardContent, CardHeader, CardTitle, Section } from "@pomyo/ui";
import { NextTodoBanner } from "./components/NextTodoBanner";
import { TodoList } from "../../../../../features/todos/components/TodoList";
import OpenTodos from "./components/OpenTodos";
import History from "./components/History";
import Header from "./components/Header";
import { TotalFocusTime, TotalSessions } from "./components/StatsCard";

export function Overview(){

    return <Section spacing="sm" className="space-y-4">
        <Header>
            <>
       <NextTodoBanner/>
            <TotalFocusTime/>
            <TotalSessions/>
            </>
        </Header>
       <div className="w-full grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-4">
       <OpenTodos/>
       <History/>
       </div>
    </Section>
}