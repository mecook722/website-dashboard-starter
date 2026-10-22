#!/bin/bash
# require-action-node.sh
# Blocks Edit/Write tools if no recent action/goal node exists in deciduous
# Exit code 2 = block the tool and show error to Claude

# Check if deciduous is initialized
if [ ! -d ".deciduous" ]; then
    # No deciduous in this project, allow all edits
    exit 0
fi

# Existence check: current `deciduous nodes` output is a table (ID  TYPE  STATUS  TITLE).
# Match real goal/action rows by column, not bracket tags (retired format), so
# node titles that merely mention node types can never satisfy or break the gate.
nodes=$(deciduous nodes 2>/dev/null | grep -E '^[0-9]+[[:space:]]+(goal|action)[[:space:]]')

if [ -z "$nodes" ]; then
    # No goal/action nodes at all - fresh project, allow edits
    exit 0
fi

# Recency check: table output carries no timestamps, so use the newest write
# to the .deciduous store as the "last node activity" signal (within 15 min).
now=$(date +%s)
if [[ "$OSTYPE" == "darwin"* ]]; then
    latest_mtime=$(find .deciduous -type f -exec stat -f %m {} + 2>/dev/null | sort -rn | head -1)
else
    latest_mtime=$(find .deciduous -type f -exec stat -c %Y {} + 2>/dev/null | sort -rn | head -1)
fi

if [ -n "$latest_mtime" ] && [ $((now - latest_mtime)) -le 900 ]; then
    # Recent node activity exists, allow the edit
    exit 0
fi

# No recent node - block and provide guidance
cat >&2 << 'EOF'
+===================================================================+
|  DECIDUOUS: No recent action/goal node found                      |
+===================================================================+
|  Before editing files, log what you're about to do:               |
|                                                                   |
|  For new work:                                                    |
|    deciduous add goal "What you're trying to achieve" -c 90       |
|                                                                   |
|  For implementation:                                              |
|    deciduous add action "What you're about to implement" -c 85    |
|                                                                   |
|  Then link to parent:                                             |
|    deciduous link <parent_id> <new_id> -r "reason"                |
+===================================================================+
EOF

exit 2
