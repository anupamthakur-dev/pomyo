import type { FocusSpaceControlsProps } from "./FocusSpaceControls";

export default function TodoIndicator({toggleProps}:Pick<FocusSpaceControlsProps,"toggleProps">){

    return <div {...toggleProps}>
       open todo
    </div>
}