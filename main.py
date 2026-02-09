import json
import random
import os
import sys

def load_questions(filepath="questions.json"):
    try:
        with open(filepath, "r", encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        print(f"Error: {filepath} not found.")
        sys.exit(1)
    except json.JSONDecodeError:
        print(f"Error: Failed to decode {filepath}. Please check JSON format.")
        sys.exit(1)

def ask_question(question_data):
    print("\n" + "="*80)
    print(f"QUESTION: {question_data['question']}")
    print("-" * 80)
    
    options = question_data.get('options', [])
    for opt in options:
        print(opt)
    
    print("-" * 80)
    user_answer = input("Your answer (e.g., A, B) or 'q' to quit: ").strip().upper()
    
    if user_answer == 'Q':
        return False
    
    correct_answer = question_data.get('answer', '').strip().upper()
    
    if user_answer == correct_answer:
        print("\n✅ CORRECT!")
    else:
        print(f"\n❌ INCORRECT. The correct answer is {correct_answer}.")
    
    explanation = question_data.get('explanation')
    if explanation:
        print(f"\nExample Explanation: {explanation}")
    
    input("\nPress Enter to continue...")
    return True

def main():
    print("Welcome to Cloud Digital Leader Revision Agent!")
    questions = load_questions()
    print(f"Loaded {len(questions)} questions.")
    
    while True:
        if not questions:
            print("No questions loaded.")
            break
            
        q = random.choice(questions)
        should_continue = ask_question(q)
        if not should_continue:
            print("Goodbye!")
            break

if __name__ == "__main__":
    main()
