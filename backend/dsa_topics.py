"""Canonical DSA topic catalog for the random topic selector."""

DSA_CATEGORIES = [
    {
        "id": "arrays-hashing",
        "name": "Arrays & Hashing",
        "color": "#6366f1",
        "topics": [
            {"key": "array-traversal", "name": "Array Traversal & Indexing", "description": "Linear scans, in-place updates, two-array techniques"},
            {"key": "hash-map", "name": "Hash Map / Hash Set", "description": "Frequency counting, complement lookup, deduplication"},
            {"key": "prefix-sum", "name": "Prefix Sum", "description": "Range sum queries, subarray sum equals k"},
            {"key": "kadane", "name": "Kadane's Algorithm", "description": "Maximum subarray sum, circular variants"},
            {"key": "array-rotation", "name": "Array Rotation & Rearrangement", "description": "Cyclic shifts, dutch national flag, rearrange"},
            {"key": "subarray-product", "name": "Subarray Product / Count", "description": "Variable window on product, count subarrays"},
        ],
    },
    {
        "id": "two-pointers",
        "name": "Two Pointers",
        "color": "#8b5cf6",
        "topics": [
            {"key": "opposite-ends", "name": "Opposite Ends Two Pointers", "description": "Sorted array pairs, container with most water"},
            {"key": "fast-slow", "name": "Fast & Slow Pointers", "description": "Cycle detection, middle of linked list"},
            {"key": "three-sum", "name": "Three Sum / K-Sum", "description": "Sort + two pointers, avoid duplicates"},
            {"key": "merge-sorted", "name": "Merge Sorted Sequences", "description": "Merge two arrays/lists, remove duplicates"},
        ],
    },
    {
        "id": "sliding-window",
        "name": "Sliding Window",
        "color": "#a855f7",
        "topics": [
            {"key": "fixed-window", "name": "Fixed Size Window", "description": "Max sum subarray of size k, window averages"},
            {"key": "variable-window", "name": "Variable Size Window", "description": "Longest substring without repeat, min window substring"},
            {"key": "window-frequency", "name": "Window with Frequency Map", "description": "Anagram windows, character replacement"},
            {"key": "monotonic-window", "name": "Monotonic Deque Window", "description": "Sliding window maximum/minimum"},
        ],
    },
    {
        "id": "stack-queue",
        "name": "Stack & Queue",
        "color": "#ec4899",
        "topics": [
            {"key": "stack-basics", "name": "Stack Basics", "description": "Valid parentheses, evaluate expressions, min stack"},
            {"key": "monotonic-stack", "name": "Monotonic Stack", "description": "Next greater element, daily temperatures, histogram"},
            {"key": "queue-bfs-layer", "name": "Queue & BFS Layer Order", "description": "Level-order traversal, shortest path unweighted"},
            {"key": "deque", "name": "Deque / Double-Ended Queue", "description": "Sliding window extrema, palindrome checks"},
        ],
    },
    {
        "id": "binary-search",
        "name": "Binary Search",
        "color": "#f43f5e",
        "topics": [
            {"key": "classic-bs", "name": "Classic Binary Search", "description": "Search sorted array, find insert position"},
            {"key": "bs-on-answer", "name": "Binary Search on Answer", "description": "Minimize maximum, capacity to ship, split array"},
            {"key": "rotated-sorted", "name": "Rotated Sorted Array", "description": "Find pivot, search in rotated array"},
            {"key": "peak-element", "name": "Peak Element / Mountain Array", "description": "Find peak, bitonic search"},
        ],
    },
    {
        "id": "linked-list",
        "name": "Linked List",
        "color": "#f97316",
        "topics": [
            {"key": "ll-traversal", "name": "Linked List Traversal", "description": "Reverse list, find length, nth from end"},
            {"key": "ll-merge", "name": "Merge Linked Lists", "description": "Merge two sorted lists, merge k lists with heap"},
            {"key": "ll-cycle", "name": "Cycle Detection", "description": "Floyd's tortoise-hare, find cycle start"},
            {"key": "ll-reorder", "name": "Reorder & Partition", "description": "Reorder list, partition around value"},
        ],
    },
    {
        "id": "trees",
        "name": "Trees",
        "color": "#eab308",
        "topics": [
            {"key": "tree-dfs", "name": "Tree DFS (Preorder/Inorder/Postorder)", "description": "Recursive traversal, path sums, diameter"},
            {"key": "tree-bfs", "name": "Tree BFS / Level Order", "description": "Zigzag level order, right side view"},
            {"key": "bst", "name": "Binary Search Tree", "description": "Validate BST, kth smallest, LCA in BST"},
            {"key": "tree-construction", "name": "Tree Construction", "description": "Build from preorder+inorder, serialize/deserialize"},
            {"key": "tree-dp", "name": "Tree DP", "description": "House robber III, max path sum, tree pruning"},
            {"key": "lca", "name": "Lowest Common Ancestor", "description": "LCA in binary tree, distance between nodes"},
        ],
    },
    {
        "id": "tries",
        "name": "Tries",
        "color": "#84cc16",
        "topics": [
            {"key": "trie-basics", "name": "Trie (Prefix Tree)", "description": "Insert/search/prefix, autocomplete"},
            {"key": "word-search-trie", "name": "Word Search II / Trie DFS", "description": "Grid + trie backtracking"},
        ],
    },
    {
        "id": "heap",
        "name": "Heap / Priority Queue",
        "color": "#22c55e",
        "topics": [
            {"key": "heap-basics", "name": "Min/Max Heap Operations", "description": "Kth largest, merge k sorted, median stream"},
            {"key": "top-k", "name": "Top K Elements", "description": "Top k frequent, closest points, reorganize string"},
            {"key": "two-heaps", "name": "Two Heaps Pattern", "description": "Find median from data stream"},
            {"key": "scheduling-heap", "name": "Task Scheduling with Heap", "description": "CPU task scheduler, meeting rooms III"},
        ],
    },
    {
        "id": "backtracking",
        "name": "Backtracking",
        "color": "#14b8a6",
        "topics": [
            {"key": "subsets", "name": "Subsets & Power Set", "description": "Include/exclude, duplicate handling"},
            {"key": "permutations", "name": "Permutations", "description": "Swap-based, used array tracking"},
            {"key": "combinations", "name": "Combinations & Combination Sum", "description": "Choose k, sum to target with reuse rules"},
            {"key": "n-queens", "name": "N-Queens / Constraint Placement", "description": "Board constraints, prune early"},
            {"key": "palindrome-partition", "name": "Palindrome Partitioning", "description": "Partition string, backtrack valid cuts"},
            {"key": "word-break-bt", "name": "Word Break (Backtracking)", "description": "Segment string with dictionary words"},
        ],
    },
    {
        "id": "graphs",
        "name": "Graphs",
        "color": "#06b6d4",
        "topics": [
            {"key": "graph-bfs", "name": "Graph BFS", "description": "Shortest path unweighted, multi-source BFS"},
            {"key": "graph-dfs", "name": "Graph DFS", "description": "Connected components, flood fill, islands"},
            {"key": "topological-sort", "name": "Topological Sort", "description": "Kahn's algorithm, course schedule, cycle detect"},
            {"key": "union-find", "name": "Union Find (DSU)", "description": "Connected components, redundant connection, accounts merge"},
            {"key": "dijkstra", "name": "Dijkstra / Shortest Path", "description": "Weighted graphs, network delay, cheapest flights"},
            {"key": "bellman-ford", "name": "Bellman-Ford", "description": "Negative edges, detect negative cycle"},
            {"key": "mst", "name": "Minimum Spanning Tree", "description": "Prim's and Kruskal's algorithms"},
            {"key": "graph-coloring", "name": "Graph Coloring / Bipartite", "description": "Bipartite check, possible bipartition"},
        ],
    },
    {
        "id": "dynamic-programming",
        "name": "Dynamic Programming",
        "color": "#3b82f6",
        "topics": [
            {"key": "dp-1d", "name": "1D DP", "description": "Climbing stairs, house robber, decode ways"},
            {"key": "dp-2d", "name": "2D DP / Grid", "description": "Unique paths, min path sum, dungeon game"},
            {"key": "knapsack-01", "name": "0/1 Knapsack", "description": "Subset sum, partition equal subset, target sum"},
            {"key": "unbounded-knapsack", "name": "Unbounded Knapsack", "description": "Coin change, perfect squares, word break DP"},
            {"key": "lis", "name": "Longest Increasing Subsequence", "description": "LIS O(n log n), Russian doll envelopes"},
            {"key": "string-dp", "name": "String DP", "description": "LCS, edit distance, palindrome subsequence"},
            {"key": "interval-dp", "name": "Interval DP", "description": "Burst balloons, matrix chain multiplication"},
            {"key": "tree-dp-graph", "name": "DP on Trees / DAG", "description": "Longest path in DAG, tree DP variants"},
            {"key": "state-dp", "name": "Bitmask / State DP", "description": "Traveling salesman, assign workers with bitmask"},
            {"key": "dp-space-opt", "name": "Space-Optimized DP", "description": "Rolling array, reduce 2D to 1D"},
        ],
    },
    {
        "id": "greedy",
        "name": "Greedy",
        "color": "#6366f1",
        "topics": [
            {"key": "interval-greedy", "name": "Interval Greedy", "description": "Non-overlapping intervals, minimum arrows"},
            {"key": "scheduling-greedy", "name": "Activity / Job Scheduling", "description": "Max events, task scheduler greedy"},
            {"key": "huffman", "name": "Huffman / Encoding Greedy", "description": "Minimum cost to connect sticks"},
            {"key": "jump-game", "name": "Jump Game / Reachability", "description": "Can reach end, minimum jumps"},
        ],
    },
    {
        "id": "intervals",
        "name": "Intervals",
        "color": "#8b5cf6",
        "topics": [
            {"key": "merge-intervals", "name": "Merge Intervals", "description": "Overlap merge, insert interval"},
            {"key": "meeting-rooms", "name": "Meeting Rooms", "description": "Can attend all, minimum rooms needed"},
            {"key": "interval-intersection", "name": "Interval Intersection", "description": "Two pointer on interval lists"},
            {"key": "employee-free-time", "name": "Employee Free Time", "description": "Merge across schedules, find gaps"},
        ],
    },
    {
        "id": "math-bit",
        "name": "Math & Bit Manipulation",
        "color": "#a855f7",
        "topics": [
            {"key": "bitwise-ops", "name": "Bitwise Operations", "description": "AND/OR/XOR, single number, power of two"},
            {"key": "bit-counting", "name": "Bit Counting", "description": "Hamming weight, counting bits DP"},
            {"key": "gcd-lcm", "name": "GCD / LCM / Number Theory", "description": "Euclidean algorithm, modular arithmetic"},
            {"key": "prime-sieve", "name": "Prime Numbers & Sieve", "description": "Sieve of Eratosthenes, prime factorization"},
        ],
    },
    {
        "id": "matrix",
        "name": "Matrix / 2D Arrays",
        "color": "#ec4899",
        "topics": [
            {"key": "matrix-traversal", "name": "Matrix Traversal", "description": "Spiral order, diagonal traversal, rotate image"},
            {"key": "matrix-search", "name": "Search in Matrix", "description": "Staircase search, sorted matrix"},
            {"key": "matrix-dp", "name": "Matrix DP / Paths", "description": "Unique paths with obstacles, max square"},
            {"key": "matrix-bfs", "name": "Matrix BFS/DFS", "description": "Islands, walls and gates, shortest path in grid"},
        ],
    },
    {
        "id": "sorting",
        "name": "Sorting & Searching",
        "color": "#f43f5e",
        "topics": [
            {"key": "comparison-sort", "name": "Comparison Sorts", "description": "Merge sort, quick sort, custom comparators"},
            {"key": "counting-sort", "name": "Counting / Bucket Sort", "description": "Non-comparison sorts, frequency buckets"},
            {"key": "custom-sort", "name": "Custom Sort Problems", "description": "Largest number, relative sort, sort colors"},
            {"key": "binary-search-variations", "name": "Binary Search Variations", "description": "First/last occurrence, lower/upper bound"},
        ],
    },
    {
        "id": "design",
        "name": "Design & Advanced Structures",
        "color": "#f97316",
        "topics": [
            {"key": "lru-cache", "name": "LRU Cache", "description": "Hash map + doubly linked list design"},
            {"key": "lfu-cache", "name": "LFU / Ordered Structures", "description": "Frequency-based eviction patterns"},
            {"key": "design-stack-queue", "name": "Design Stack/Queue/HashMap", "description": "Min stack, queue using stacks, hash map design"},
        ],
    },
]


import copy

CUSTOM_CATEGORY_COLOR = "#e879f9"
MY_TOPICS_CATEGORY = {
    "id": "my-topics",
    "name": "My Topics",
    "color": CUSTOM_CATEGORY_COLOR,
    "topics": [],
}


def all_topic_keys(categories=None):
    cats = categories or DSA_CATEGORIES
    return [t["key"] for cat in cats for t in cat["topics"]]


def find_topic(key: str, categories=None):
    cats = categories or DSA_CATEGORIES
    for cat in cats:
        for t in cat["topics"]:
            if t["key"] == key:
                return cat, t
    return None, None


def merge_custom_topics(categories, custom_rows):
    """Attach user-added topics to matching categories or a My Topics bucket."""
    cats = copy.deepcopy(categories)
    by_name = {c["name"].lower(): c for c in cats}
    my_topics = None

    for row in custom_rows:
        topic = {
            "key": f"custom-{row['id']}",
            "name": row["name"],
            "description": row.get("description") or "",
            "custom": True,
            "custom_id": row["id"],
        }
        cat_name = (row.get("category") or "Custom").strip()
        target = by_name.get(cat_name.lower())
        if target:
            target["topics"].append(topic)
        else:
            if my_topics is None:
                my_topics = copy.deepcopy(MY_TOPICS_CATEGORY)
                my_topics["name"] = cat_name if cat_name != "Custom" else "My Topics"
                cats.append(my_topics)
                by_name[my_topics["name"].lower()] = my_topics
            my_topics["topics"].append(topic)

    return cats