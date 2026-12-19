const hasMore = (collected, total) => collected < total;

export const readAllKnowledge = async (fetchPage, projectId) => {
  const plans = [];
  const todos = [];
  let plansTotal = Infinity;
  let todosTotal = Infinity;
  while (hasMore(plans.length, plansTotal) || hasMore(todos.length, todosTotal)) {
    const page = await fetchPage(projectId, { plansOffset: plans.length, todosOffset: todos.length });
    const addedPlans = page.plans.length;
    const addedTodos = page.todos.length;
    plans.push(...page.plans);
    todos.push(...page.todos);
    plansTotal = page.plansTotal;
    todosTotal = page.todosTotal;
    if (addedPlans === 0 && addedTodos === 0) break;
  }
  return { plans, todos };
};
