import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { serverOf } from '../src/server'
import * as TodoRepo from '../src/repo/todo'
import { FastifyInstance } from 'fastify'
import { Todo, TodoBody } from '../src/types/todo'

describe('Todo API Testing', () => {
  let server: FastifyInstance

  beforeAll(async () => {
    server = serverOf()
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  test('When receive a GET /api/v1/todos request, Then it should response an array of todos', async () => {
    // arrange: mock the repo function to return an array of todos
    const todos: Array<Todo> = [
      {
        id: '1',
        name: 'todo 1',
        description: 'description 1',
        status: false
      },
      {
        id: '2',
        name: 'todo 2',
        description: 'description 2',
        status: true
      }
    ]
    // Mock findAllTodos get all todos from database
    vi.spyOn(TodoRepo, 'findAllTodos').mockImplementation(async () => todos)

    // act: receive a GET /api/v1/todos request
    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/todos'
    })

    // assert: response should be an array of todos
    const result = JSON.parse(response.body)['todos']
    expect(result).toStrictEqual(todos)
  })

  test('Given an empty array return from repo function, When receive a GET /api/v1/todos request, Then it should response an empty array', async () => {
    // arrange: mock the repo function to return an empty array
    vi.spyOn(TodoRepo, 'findAllTodos').mockImplementation(async () => [])

    // act: receive a GET /api/v1/todos request
    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/todos'
    })

    // assert: response should be an empty array
    const todos = JSON.parse(response.body)['todos']
    expect(todos).toStrictEqual([])
  })

  test('Given a valid ID and status, When receive a PUT /api/v1/todos/:id request, Then it should response the updated todo object', async () => {
    // arrange: mock the repo function to return an updated todo object
    const updatedTodo: Todo = {
      id: '1',
      name: 'todo 1',
      description: 'description 1',
      status: true
    }
    vi.spyOn(TodoRepo, 'updateTodoById').mockImplementation(async () => updatedTodo)

    // act: receive a PUT /api/v1/todos/:id request
    const response = await server.inject({
      method: 'PUT',
      url: '/api/v1/todos/1',
      payload: {
        status: true
      }
    })

    // assert: response should be the updated todo object
    const result = JSON.parse(response.body)['todo']
    expect(response.statusCode).toBe(200)
    expect(result).toStrictEqual(updatedTodo)
  })

  test('Given an invalid ID, When receive a PUT /api/v1/todos/:id request, Then it should response with status code 404', async () => {
    // arrange: mock the repo function to return null
    vi.spyOn(TodoRepo, 'updateTodoById').mockImplementation(async () => null)

    // act: receive a PUT /api/v1/todos/:id request
    const response = await server.inject({
      method: 'PUT',
      url: '/api/v1/todos/invalid-id',
      payload: {
        status: true
      }
    })

    // assert: response should with status code 404
    expect(response.statusCode).toBe(404)

  })

  test('Given createTodo succeeds, When receive a POST /api/v1/todos request, Then it should response status 201 and created todo', async () => {
    // arrange:
    // 1) 準備要新增的 todo payload
    // 2) mock TodoRepo.createTodo 讓它回傳建立完成的 todo
    const payload: TodoBody = {
      name: 'new todo',
      description: 'new description'
    }
    const createdTodo: Todo = {
      id: 'created-id-1',
      name: payload.name,
      description: payload.description,
      status: false
    }
    const createTodoSpy = vi.spyOn(TodoRepo, 'createTodo').mockImplementation(async () => createdTodo)

    // act:
    // 1) 對 /api/v1/todos 發送 POST request
    // 2) 帶入上述 payload
    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/todos',
      payload
    })

    // assert:
    // 1) 驗證 response.statusCode 為 201
    // 2) 驗證 response.body.todo 與 mock 回傳一致
    const result = JSON.parse(response.body)['todo']
    expect(response.statusCode).toBe(201)
    expect(result).toStrictEqual(createdTodo)
  })

  test('Given deleteTodoById succeeds, When receive a DELETE /api/v1/todos/:id request, Then it should response status 204', async () => {
    // arrange:
    // 1) 準備存在的 todo id
    // 2) mock TodoRepo.deleteTodoById 讓它回傳代表刪除成功的結果
    const id = '1'
    const deleteSpy = vi.spyOn(TodoRepo, 'deleteTodoById').mockImplementation(async () => ({ acknowledged: true } as any))

    // act:
    // 1) 對 /api/v1/todos/:id 發送 DELETE request
    const response = await server.inject({
      method: 'DELETE',
      url: `/api/v1/todos/${id}`
    })

    // assert:
    // 1) 驗證 response.statusCode 為 204
    // 2) 驗證 response.body 為空或符合 204 回應格式
    expect(response.statusCode).toBe(204)
    expect(response.body).toBe('')
    expect(deleteSpy).toHaveBeenCalledWith(id)
  })

  test('Given deleteTodoById returns null, When receive a DELETE /api/v1/todos/:id request, Then it should response status 404', async () => {
    // arrange:
    // 1) 準備不存在的 todo id
    // 2) mock TodoRepo.deleteTodoById 回傳 null (或等價的 not found 結果)
    const id = 'invalid-id'
    const deleteSpy = vi.spyOn(TodoRepo, 'deleteTodoById').mockImplementation(async () => null as any)

    // act:
    // 1) 對 /api/v1/todos/:id 發送 DELETE request
    const response = await server.inject({
      method: 'DELETE',
      url: `/api/v1/todos/${id}`
    })

    // assert:
    // 1) 驗證 response.statusCode 為 404
    // 2) 驗證 response.body 的錯誤訊息（例如 Not Found Todo）
    const result = JSON.parse(response.body)
    expect(response.statusCode).toBe(404)
    expect(result.msg).toContain(`Not Found Todo:${id}`)
    expect(deleteSpy).toHaveBeenCalledWith(id)
  })

  test('Given service throws unexpected error, When receive a GET /api/v1/todos request, Then it should response status 500', async () => {
    // arrange:
    // 1) mock TodoRepo.findAllTodos 讓它 throw error
    vi.spyOn(TodoRepo, 'findAllTodos').mockImplementation(async () => {
      throw new Error('db unavailable')
    })

    // act:
    // 1) 對 /api/v1/todos 發送 GET request
    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/todos'
    })

    // assert:
    // 1) 驗證 response.statusCode 為 500
    // 2) 驗證 response.body 含有 server error 訊息
    expect(response.statusCode).toBe(500)
    expect(response.body).toContain('[Server Error]:')
  })
})
