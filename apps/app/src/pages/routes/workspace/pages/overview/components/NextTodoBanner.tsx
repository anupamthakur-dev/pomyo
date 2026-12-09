import { Badge, Button, Card, CardContent, CardFooter, CardHeader, CardTitle } from "@pomyo/ui";
import { useTimer } from "../../../../../../features/timer"
import { usePomyo } from "../../../../../../PomyoProvider";
import { TodoFocusAction } from "../../../../../../features/todos/components/TodoFocusAction";

export function NextTodoBanner(){
   const {pomodoro} = useTimer();
   const {todos} = usePomyo();


   
   const todo = pomodoro.nextTodo ? todos.getSnapshot().find((todo)=>todo.id === pomodoro.nextTodo): todos.getSnapshot().find(({completion})=>!completion)

    if(!todo) return;

   return <Card className="grow-1 min-w-sm max-w-lg bg-primary">
    <CardHeader className="flex-row  justify-between items-center ">
       <Badge variant={"secondary"} className="h-fit">Up next</Badge>
       <TodoFocusAction todo={todo}/>
    </CardHeader>
    <CardContent>
      <CardTitle className="mt-auto text-heading block w-full max-w-48 truncate sm:max-w-lg ">{todo.title}</CardTitle>

    </CardContent>
   </Card>
}