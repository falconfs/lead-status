export const USER_TODO_PREFIX = '[Du]';

const isWaitingTodo = (todo) => !todo.completed && todo.text.startsWith(USER_TODO_PREFIX);

const toWaitingItem = (todo) => ({
  id: todo.id,
  text: todo.text.slice(USER_TODO_PREFIX.length).trim(),
});

const buildLead = (projectId, plan, todos) => {
  const planTodos = todos.filter((todo) => todo.planId === plan.id);
  return {
    projectId,
    sessionId: plan.sessionId,
    planId: plan.id,
    title: plan.title,
    done: planTodos.filter((todo) => todo.completed).length,
    total: planTodos.length,
    waiting: planTodos.filter(isWaitingTodo).map(toWaitingItem),
  };
};

export const buildLeads = (projectKnowledge) =>
  projectKnowledge.flatMap(({ projectId, plans, todos }) =>
    plans
      .filter((plan) => plan.sessionId)
      .map((plan) => buildLead(projectId, plan, todos)),
  );
